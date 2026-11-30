'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var savedCache;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeMock() {
        var calls = [];
        var provider = {
            addProbe: sinon.spy(function (name) {
                calls.push('addProbe');
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy(function () {
                calls.push('enable');
            })
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, mod: mod, calls: calls };
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify and returns it', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.mod;
            });
            assert.strictEqual(m.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.mod.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe with its name as first argument', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.mod;
            });
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.provider.addProbe.callCount, names.length);

            var calledNames = m.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames.slice().sort(), names.slice().sort());
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.mod;
            });
            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
            });
        });

        it('calls addProbe with this bound to the provider', function () {
            var m = makeMock();
            loadFresh(function () {
                return m.mod;
            });
            assert.ok(m.provider.addProbe.alwaysCalledOn(m.provider));
        });

        it('enables the provider once, after all probes are added', function () {
            var m = makeMock();
            loadFresh(function () {
                return m.mod;
            });
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.strictEqual(m.calls[m.calls.length - 1], 'enable');
            assert.strictEqual(
                m.calls.filter(function (c) {
                    return c === 'enable';
                }).length,
                1
            );
        });

        it('adds a nextId function that returns increasing integers', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.mod;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = loadFresh(failing);
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function', fn);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var result = loadFresh(failing);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var result = loadFresh(failing);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof result._rstfy_probes[name].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[name].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('still provides nextId', function () {
            var result = loadFresh(failing);
            var a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });

        it('falls back when createDTraceProvider throws', function () {
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('module caching', function () {
        it('returns the same provider object on repeated require', function () {
            var m = makeMock();
            var first = loadFresh(function () {
                return m.mod;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(m.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });

        it('nextId state is shared across requires', function () {
            var m = makeMock();
            var first = loadFresh(function () {
                return m.mod;
            });
            var a = first.nextId();
            var b = require(DTRACE_PATH).nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
