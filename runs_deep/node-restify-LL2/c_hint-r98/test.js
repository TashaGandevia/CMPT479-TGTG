'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('registers every probe with a fire function', function () {
            var provider = freshRequire();
            var probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {});
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var provider = freshRequire();
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = freshRequire();
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = freshRequire();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;

        beforeEach(function () {
            fake = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy()
            };
            fake.addProbe = sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            });
            created = {
                createDTraceProvider: sinon.spy(function () {
                    return fake;
                })
            };
            stubDtraceProvider(function () {
                return created;
            });
        });

        it('creates a provider named restify', function () {
            var provider = freshRequire();
            assert.strictEqual(provider, fake);
            assert.ok(created.createDTraceProvider.calledOnce);
            assert.strictEqual(created.createDTraceProvider.firstCall.args[0],
                'restify');
        });

        it('adds each probe with its name as first argument', function () {
            var provider = freshRequire();
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                assert.ok(names.indexOf(call.args[0]) !== -1);
                assert.strictEqual(call.thisValue, fake);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var provider = freshRequire();
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                freshRequire();
                assert.ok(fake.enable.calledOnce);
                assert.ok(fake.enable.calledAfter(
                    fake.addProbe.lastCall ? fake.addProbe : fake.enable));
            });

        it('adds a nextId function to the provider', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize when required again', function () {
            freshRequire();
            require('../lib/dtrace.js');
            assert.ok(created.createDTraceProvider.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the stub provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
