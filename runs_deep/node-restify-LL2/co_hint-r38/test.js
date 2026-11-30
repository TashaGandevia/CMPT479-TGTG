const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCacheEntry;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    function stubDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        const createDTraceProvider = sinon.spy(function () {
            return provider;
        });
        return { provider, createDTraceProvider };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            const fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });

            const result = require('../lib/dtrace.js');

            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            const fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });

            const result = require('../lib/dtrace.js');

            assert.ok(fake.provider.addProbe.callCount > 0);
            const names = [];
            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                names.push(args[0]);
                // remaining args are the probe argument types
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });

            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n],
                    fake.provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider after adding probes', function () {
            const fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });

            require('../lib/dtrace.js');

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });

        it('adds a nextId function that returns increasing ids', function () {
            const fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });

            const result = require('../lib/dtrace.js');

            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same singleton on subsequent requires', function () {
            const fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });

            const first = require('../lib/dtrace.js');
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const result = require('../lib/dtrace.js');

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.disable();
                result.removeProbe();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            const result = require('../lib/dtrace.js');

            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                const probe = result._rstfy_probes[k];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            const result = require('../lib/dtrace.js');
            const p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('provides nextId that increments from 1', function () {
            const result = require('../lib/dtrace.js');

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('has fresh id state when module is reloaded', function () {
            const first = require('../lib/dtrace.js');
            first.nextId();
            first.nextId();

            delete require.cache[DTRACE_PATH];
            const second = require('../lib/dtrace.js');

            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
