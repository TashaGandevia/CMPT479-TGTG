'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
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

    function makeMockProvider() {
        return {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var createSpy;
        var provider;

        beforeEach(function () {
            mock = makeMockProvider();
            createSpy = sinon.spy(function () {
                return mock;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            provider = freshRequire();
        });

        it('creates a provider named "restify" and exports it', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(mock.enable.callCount, 1);
        });

        it('registers every probe with its name as first argument', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(mock.addProbe.callCount, keys.length);
            var names = mock.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(names.sort(), keys.slice().sort());
            mock.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1, 'probe has argument types');
            });
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (k) {
                assert.strictEqual(provider._rstfy_probes[k].name, k);
            });
        });

        it('adds a nextId function that returns increasing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(mock.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('adds a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = freshRequire();
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('fresh loads', function () {
        it('produce independent providers with independent id counters', function () {
            stubDtraceProvider(function () {
                throw new Error('no dtrace');
            });
            var first = freshRequire();
            first.nextId();
            first.nextId();
            var second = freshRequire();
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
