'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var cachedBefore;

    function loadWith(behaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
            }
            return originalLoad.apply(Module, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFake() {
        var fake = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return fake;
            })
        };
        return { fake: fake, dtrace: dtrace };
    }

    beforeEach(function () {
        cachedBefore = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (cachedBefore) {
            require.cache[DTRACE_PATH] = cachedBefore;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var m = makeFake();
            var provider = loadWith(function () {
                return m.dtrace;
            });

            assert.strictEqual(provider, m.fake);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('registers every probe with its name as first argument', function () {
            var m = makeFake();
            var provider = loadWith(function () {
                return m.dtrace;
            });

            assert.ok(m.fake.addProbe.callCount > 0);
            var names = m.fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('calls addProbe with provider as this', function () {
            var m = makeFake();
            loadWith(function () {
                return m.dtrace;
            });
            assert.ok(m.fake.addProbe.alwaysCalledOn(m.fake));
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeFake();
            loadWith(function () {
                return m.dtrace;
            });
            assert.strictEqual(m.fake.enable.callCount, 1);
            assert.ok(
                m.fake.enable.calledAfter(
                    m.fake.addProbe.lastCall
                        ? m.fake.addProbe
                        : m.fake.addProbe
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            var m = makeFake();
            var provider = loadWith(function () {
                return m.dtrace;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var provider = loadFallback();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('no-op addProbe returns an object with fire', function () {
            var provider = loadFallback();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var provider = loadFallback();
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides a working nextId', function () {
            var provider = loadFallback();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var m = makeFake();
            var first = loadWith(function () {
                return m.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.fake.enable.callCount, 1);
        });
    });
});
