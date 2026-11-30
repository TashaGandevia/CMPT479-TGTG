const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let originalCache;

    beforeEach(function () {
        originalLoad = Module._load;
        originalCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (originalCache) {
            require.cache[DTRACE_PATH] = originalCache;
        }
    });

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

    function loadWithDtraceProvider(fakeProvider) {
        const createDTraceProvider = sinon.spy(function () {
            return fakeProvider;
        });
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return { createDTraceProvider: createDTraceProvider };
            }
            return originalLoad.apply(this, arguments);
        };
        const result = require('../lib/dtrace.js');
        return { result: result, createDTraceProvider: createDTraceProvider };
    }

    function loadWithoutDtraceProvider() {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                throw new Error("Cannot find module 'dtrace-provider'");
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and exports it', function () {
            const fake = makeFakeProvider();
            const loaded = loadWithDtraceProvider(fake);

            assert.strictEqual(loaded.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                loaded.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(loaded.result, fake);
        });

        it('registers every probe via addProbe with the name first', function () {
            const fake = makeFakeProvider();
            const loaded = loadWithDtraceProvider(fake);
            const provider = loaded.result;

            assert.ok(fake.addProbe.callCount > 0);
            const names = fake.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );

            fake.addProbe.args.forEach(function (a, i) {
                // the returned probe is stored under its name
                assert.strictEqual(
                    provider._rstfy_probes[a[0]],
                    fake.addProbe.returnValues[i]
                );
                // remaining args are the probe argument types
                assert.ok(a.length > 1);
            });
        });

        it('calls addProbe with the provider as `this`', function () {
            const fake = makeFakeProvider();
            loadWithDtraceProvider(fake);
            assert.ok(fake.addProbe.alwaysCalledOn(fake));
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeProvider();
            loadWithDtraceProvider(fake);

            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns incrementing ids', function () {
            const fake = makeFakeProvider();
            const provider = loadWithDtraceProvider(fake).result;

            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadWithoutDtraceProvider();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = loadWithoutDtraceProvider();
            const probe = provider.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const provider = loadWithoutDtraceProvider();

            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides nextId', function () {
            const provider = loadWithoutDtraceProvider();
            assert.strictEqual(typeof provider.nextId, 'function');
            const first = provider.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('static (singleton) behaviour', function () {
        it('returns the same provider on repeated requires', function () {
            const fake = makeFakeProvider();
            const loaded = loadWithDtraceProvider(fake);
            const again = require('../lib/dtrace.js');

            assert.strictEqual(again, loaded.result);
            assert.strictEqual(loaded.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('creates a fresh provider when module cache is cleared', function () {
            const first = loadWithoutDtraceProvider();
            delete require.cache[DTRACE_PATH];
            const second = loadWithoutDtraceProvider();

            assert.notStrictEqual(first, second);
        });
    });
});
