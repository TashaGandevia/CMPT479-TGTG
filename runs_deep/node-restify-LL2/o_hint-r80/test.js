'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;
    var originalCacheEntry;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    beforeEach(function () {
        originalLoad = Module._load;
        originalCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (originalCacheEntry) {
            require.cache[DTRACE_PATH] = originalCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.ok(provider);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof provider._rstfy_probes[name].fire,
                    'function');
            });
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probes returned by addProbe', function () {
            fakeProvider.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(provider._rstfy_probes[name],
                    fakeProvider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });
    });
});
