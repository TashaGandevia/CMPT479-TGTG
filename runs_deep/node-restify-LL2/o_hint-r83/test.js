'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshLoad() {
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

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshLoad();
        });

        it('exports a fallback provider with the expected API', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with a callable fire function', function () {
            var probes = provider._rstfy_probes;
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof probes[name].fire, 'function');
                // should not throw
                probes[name].fire(function () {
                    return [];
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns incrementing integers starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return {
                        probeName: name,
                        fire: function () {}
                    };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            var provider = freshLoad();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            var provider = freshLoad();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);

            fakeProvider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(args[0], names[i]);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var provider = freshLoad();
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].probeName,
                    name);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                freshLoad();
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(fakeProvider.addProbe.calledBefore(
                    fakeProvider.enable));
            });

        it('adds a working nextId function', function () {
            var provider = freshLoad();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = freshLoad();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
