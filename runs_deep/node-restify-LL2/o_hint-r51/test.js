'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

/**
 * Loads a fresh copy of lib/dtrace.js, intercepting require('dtrace-provider').
 * @param {Function} interceptor - called in place of require('dtrace-provider')
 * @returns {Object} the exported provider
 */
function loadFresh(interceptor) {
    var originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];

    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return interceptor();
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
        probes: {}
    };
    var provider = {
        addProbe: function addProbe() {
            var args = Array.prototype.slice.call(arguments);
            state.addProbeCalls.push(args);
            var probe = {name: args[0], fire: function fire() {}};
            state.probes[args[0]] = probe;
            return probe;
        },
        enable: function enable() {
            state.enableCalls++;
        },
        fire: function fire() {},
        removeProbe: function removeProbe() {},
        disable: function disable() {}
    };
    var dtrace = {
        createDTraceProvider: function createDTraceProvider(name) {
            state.createdWith.push(name);
            return provider;
        }
    };
    return {dtrace: dtrace, provider: provider, state: state};
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.deepStrictEqual(fake.state.createdWith, ['restify']);
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.state.addProbeCalls.length, names.length);

            fake.state.addProbeCalls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores the probes returned by addProbe in _rstfy_probes',
        function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name],
                    fake.state.probes[name]);
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.state.enableCalls, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider with the expected API', function () {
            var result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof result[fn], 'function', fn);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with firable stub probes', function () {
            var result = loadFallback();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = result._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var result = loadFallback();
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId increments from 1', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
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

    describe('static (singleton) behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.state.createdWith.length, 1);
            assert.strictEqual(fake.state.enableCalls, 1);
        });

        it('nextId state is shared across requires', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(require(DTRACE_PATH).nextId(), 2);
        });
    });
});
