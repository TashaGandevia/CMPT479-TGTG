'use strict';

var assert = require('assert');
var Module = require('module');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad;

    beforeEach(function () {
        origLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(Module, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeMockDtrace() {
        var state = {
            createdWith: [],
            addProbeCalls: [],
            enableCalls: 0,
            provider: null
        };
        state.provider = {
            addProbe: function () {
                var args = Array.prototype.slice.call(arguments);
                var probe = { fire: function () {}, name: args[0] };
                state.addProbeCalls.push({ args: args, probe: probe });
                return probe;
            },
            enable: function () {
                state.enableCalls++;
            }
        };
        state.dtrace = {
            createDTraceProvider: function (name) {
                state.createdWith.push(name);
                return state.provider;
            }
        };
        return state;
    }

    describe('with dtrace-provider unavailable (fallback)', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a stub provider with the expected methods', function () {
            var provider = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var provider = loadFallback();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            var provider = loadFallback();
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = loadFallback();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var state = makeMockDtrace();
            var provider = loadWithDtraceProvider(function () {
                return state.dtrace;
            });
            assert.strictEqual(provider, state.provider);
            assert.deepStrictEqual(state.createdWith, ['restify']);
        });

        it('adds each probe with name first and enables once', function () {
            var state = makeMockDtrace();
            var provider = loadWithDtraceProvider(function () {
                return state.dtrace;
            });
            assert.ok(state.addProbeCalls.length > 0);
            assert.strictEqual(state.enableCalls, 1);

            var keys = Object.keys(provider._rstfy_probes);
            assert.strictEqual(keys.length, state.addProbeCalls.length);
            state.addProbeCalls.forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name], call.probe);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('adds nextId to the provider', function () {
            var state = makeMockDtrace();
            var provider = loadWithDtraceProvider(function () {
                return state.dtrace;
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var state = makeMockDtrace();
            var a = loadWithDtraceProvider(function () {
                return state.dtrace;
            });
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(state.createdWith.length, 1);
            assert.strictEqual(state.enableCalls, 1);
        });
    });
});
