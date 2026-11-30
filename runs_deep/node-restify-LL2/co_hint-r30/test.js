const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWith(dtraceBehavior) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        const result = require(DTRACE_PATH);
        Module._load = originalLoad;
        return result;
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        const lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            const f = makeFakeProvider();
            const result = loadWith(function () {
                return f.lib;
            });
            sinon.assert.calledOnce(f.lib.createDTraceProvider);
            sinon.assert.calledWith(f.lib.createDTraceProvider, 'restify');
            assert.strictEqual(result, f.provider);
        });

        it('registers every probe with its name as first argument', function () {
            const f = makeFakeProvider();
            const result = loadWith(function () {
                return f.lib;
            });
            assert.ok(f.provider.addProbe.callCount > 0);
            const names = f.provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                names.length
            );
            names.forEach(function (n) {
                assert.ok(result._rstfy_probes[n]);
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
        });

        it('calls addProbe with the provider as this', function () {
            const f = makeFakeProvider();
            loadWith(function () {
                return f.lib;
            });
            assert.ok(f.provider.addProbe.alwaysCalledOn(f.provider));
        });

        it('enables the provider once, after all probes are added', function () {
            const f = makeFakeProvider();
            loadWith(function () {
                return f.lib;
            });
            sinon.assert.calledOnce(f.provider.enable);
            const lastAdd = f.provider.addProbe.lastCall;
            assert.ok(f.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that increments', function () {
            const f = makeFakeProvider();
            const result = loadWith(function () {
                return f.lib;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same cached provider on subsequent requires', function () {
            const f = makeFakeProvider();
            const result = loadWith(function () {
                return f.lib;
            });
            assert.strictEqual(require(DTRACE_PATH), result);
            sinon.assert.calledOnce(f.lib.createDTraceProvider);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            const result = loadFallback();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probe objects', function () {
            const result = loadFallback();
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
            });
        });

        it('provides nextId that increments from 1', function () {
            const result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const lib = {
                createDTraceProvider: sinon.stub().throws(new Error('boom'))
            };
            const result = loadWith(function () {
                return lib;
            });
            sinon.assert.calledOnce(lib.createDTraceProvider);
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
