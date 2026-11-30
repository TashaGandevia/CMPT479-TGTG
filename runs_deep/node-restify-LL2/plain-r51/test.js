const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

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

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), fake: true };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            const provider = makeFakeProvider();
            const create = sinon.spy(function () {
                return provider;
            });
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers every probe with its name first and enables once', function () {
            const provider = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => provider };
            });

            assert.ok(provider.addProbe.callCount > 0);
            const names = provider.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.ok(names.indexOf('route-start') !== -1);
            assert.strictEqual(provider.enable.callCount, 1);

            // enable is called after all probes were added
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                )
            );

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    result._rstfy_probes[n],
                    provider.addProbe.returnValues[i]
                );
            });
        });

        it('passes probe argument types after the name', function () {
            const provider = makeFakeProvider();
            loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => provider };
            });
            provider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('adds a nextId function that increments from 1', function () {
            const provider = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => provider };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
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

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadFallback();
            const p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probe objects', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('provides nextId that increments', function () {
            const result = loadFallback();
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('when the module is required repeatedly', function () {
        it('returns the same cached provider and does not re-register probes', function () {
            const provider = makeFakeProvider();
            const create = sinon.spy(function () {
                return provider;
            });
            const first = loadWithDtraceProvider(function () {
                return { createDTraceProvider: create };
            });
            const second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(provider.enable.callCount, 1);
        });

        it('shares ID state across consumers', function () {
            const first = loadWithDtraceProvider(function () {
                throw new Error('nope');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
