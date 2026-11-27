'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;

    function freshRequire(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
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

    function makeFakeDtrace() {
        var state = {
            createdWith: [],
            addProbeCalls: [],
            enableCalls: 0,
            provider: null
        };
        var fake = {
            createDTraceProvider: function (name) {
                state.createdWith.push(name);
                var provider = {
                    addProbe: function () {
                        var args = Array.prototype.slice.call(arguments);
                        state.addProbeCalls.push(args);
                        return { name: args[0], fire: function () {} };
                    },
                    enable: function () {
                        state.enableCalls++;
                    }
                };
                state.provider = provider;
                return provider;
            }
        };
        return { fake: fake, state: state };
    }

    afterEach(function () {
        if (originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify"', function () {
            var f = makeFakeDtrace();
            var provider = freshRequire(function () {
                return f.fake;
            });
            assert.deepStrictEqual(f.state.createdWith, ['restify']);
            assert.strictEqual(provider, f.state.provider);
        });

        it('registers every probe with its name first and enables once',
        function () {
            var f = makeFakeDtrace();
            var provider = freshRequire(function () {
                return f.fake;
            });
            assert.ok(f.state.addProbeCalls.length > 0);
            var names = f.state.addProbeCalls.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.ok(names.indexOf('route-start') !== -1);
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
            assert.strictEqual(f.state.enableCalls, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            var f = makeFakeDtrace();
            var provider = freshRequire(function () {
                return f.fake;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('with dtrace-provider unavailable', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var provider = freshRequire(failing);
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var provider = freshRequire(failing);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var provider = freshRequire(failing);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            var provider = freshRequire(failing);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var f = makeFakeDtrace();
            var provider = freshRequire(function () {
                return f.fake;
            });
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(f.state.createdWith.length, 1);
            assert.strictEqual(f.state.enableCalls, 1);
        });
    });
});
