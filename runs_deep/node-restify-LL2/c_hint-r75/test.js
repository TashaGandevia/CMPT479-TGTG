'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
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
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        var state = {
            createdWith: [],
            addProbeCalls: [],
            enableCalls: 0,
            probes: {}
        };
        var provider = {
            addProbe: function addProbe() {
                var args = Array.prototype.slice.call(arguments);
                state.addProbeCalls.push(args);
                var probe = { name: args[0], fire: function () {} };
                state.probes[args[0]] = probe;
                return probe;
            },
            enable: function enable() {
                state.enableCalls++;
            }
        };
        state.provider = provider;
        state.module = {
            createDTraceProvider: function (name) {
                state.createdWith.push(name);
                return provider;
            }
        };
        return state;
    }

    beforeEach(function () {
        originalLoad = Module._load;
        originalCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (originalCacheEntry) {
            require.cache[DTRACE_PATH] = originalCacheEntry;
        }
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.module;
            });
            assert.deepStrictEqual(fake.createdWith, ['restify']);
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.module;
            });
            assert.ok(fake.addProbeCalls.length > 0);
            fake.addProbeCalls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
            var names = fake.addProbeCalls.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probes returned by addProbe in _rstfy_probes',
        function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.module;
            });
            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name],
                    fake.probes[name]);
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.module;
            });
            assert.strictEqual(fake.enableCalls, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.module;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.module;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.enableCalls, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('does not throw and returns a stub provider', function () {
            var result;
            assert.doesNotThrow(function () {
                result = loadFallback();
            });
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
        });

        it('stub addProbe returns an object with a callable fire',
        function () {
            var result = loadFallback();
            var probe = result.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with stub probes', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = loadFallback();
            assert.strictEqual(require(DTRACE_PATH), first);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the stub provider', function () {
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });
});
