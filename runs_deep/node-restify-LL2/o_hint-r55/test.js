'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    var origLoad = Module._load;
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

function makeMockDtrace() {
    var probes = [];
    var provider = {
        addProbe: sinon.spy(function () {
            var p = { fire: sinon.spy(), name: arguments[0] };
            probes.push(p);
            return p;
        }),
        enable: sinon.spy(),
        disable: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider, probes: probes };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var m = makeMockDtrace();
            var result = loadFresh(function () {
                return m.dtrace;
            });
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            var m = makeMockDtrace();
            var result = loadFresh(function () {
                return m.dtrace;
            });

            assert.ok(m.provider.addProbe.callCount > 0);
            var names = m.provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );

            names.forEach(function (name, i) {
                assert.strictEqual(result._rstfy_probes[name], m.probes[i]);
            });
        });

        it('passes probe argument types after the name', function () {
            var m = makeMockDtrace();
            loadFresh(function () {
                return m.dtrace;
            });
            m.provider.addProbe.args.forEach(function (a) {
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var m = makeMockDtrace();
            loadFresh(function () {
                return m.dtrace;
            });
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            var m = makeMockDtrace();
            var result = loadFresh(function () {
                return m.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = loadFresh(failing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a no-op fire',
        function () {
            var result = loadFresh(failing);
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('still populates _rstfy_probes with fire-able probes',
        function () {
            var result = loadFresh(failing);
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    result._rstfy_probes[k].fire();
                });
            });
        });

        it('provides nextId', function () {
            var result = loadFresh(failing);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider object on repeated require',
        function () {
            var m = makeMockDtrace();
            var first = loadFresh(function () {
                return m.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });

        it('shares nextId state across requires', function () {
            var m = makeMockDtrace();
            var first = loadFresh(function () {
                return m.dtrace;
            });
            var a = first.nextId();
            var b = require(DTRACE_PATH).nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
