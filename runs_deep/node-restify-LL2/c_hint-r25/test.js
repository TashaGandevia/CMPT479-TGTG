const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve(path.join('..', 'lib', 'dtrace.js'));

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (Module._load !== originalLoad && originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named restify', function () {
            const fake = makeFakeProvider();
            const create = sinon.stub().returns(fake);
            const result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe, stores them and enables the provider', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: () => fake };
            });

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            assert.strictEqual(fake.addProbe.callCount, names.length);

            fake.addProbe.args.forEach(function (args) {
                assert.ok(names.indexOf(args[0]) !== -1);
            });
            names.forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });

            assert.ok(fake.enable.calledOnce);
            // enable is called after all probes were added
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function that increments from 1', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: () => fake };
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

        it('falls back to a no-op provider', function () {
            const result = loadFallback();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns a probe with a no-op fire', function () {
            const result = loadFallback();
            const probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with a probe for each name', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);

            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId that increments sequentially', function () {
            const result = loadFallback();
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const fake = makeFakeProvider();
            const first = loadFresh(function () {
                return { createDTraceProvider: () => fake };
            });
            const second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.ok(fake.enable.calledOnce);
        });

        it('creates a fresh provider when module is reloaded', function () {
            const fake1 = makeFakeProvider();
            const fake2 = makeFakeProvider();
            const r1 = loadFresh(function () {
                return { createDTraceProvider: () => fake1 };
            });
            const r2 = loadFresh(function () {
                return { createDTraceProvider: () => fake2 };
            });

            assert.strictEqual(r1, fake1);
            assert.strictEqual(r2, fake2);
            assert.notStrictEqual(r1, r2);
            // ID counter is per module instance
            assert.strictEqual(r2.nextId(), 1);
        });
    });
});
