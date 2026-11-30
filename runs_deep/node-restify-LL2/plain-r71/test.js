const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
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

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            const fake = makeFakeProvider();
            const create = sinon.stub().returns(fake);
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe, stores them and enables the provider once', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => fake };
            });

            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(fake.enable.calledOnce);
            assert.strictEqual(typeof result._rstfy_probes, 'object');
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.addProbe.callCount
            );

            fake.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(call.thisValue, fake);
            });
        });

        it('enables the provider after adding all probes', function () {
            const fake = makeFakeProvider();
            loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => fake };
            });
            const lastAdd = fake.addProbe.lastCall;
            assert.ok(fake.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that returns increasing ids starting at 1', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return { createDTraceProvider: () => fake };
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            const fake = makeFakeProvider();
            const create = sinon.stub().returns(fake);
            const first = loadWithDtraceProvider(function () {
                return { createDTraceProvider: create };
            });
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(create.calledOnce);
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
                    assert.strictEqual(typeof result[m], 'function', m);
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
            const probe = result.addProbe('x', 'int');
            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with fallback probes', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('provides a working nextId', function () {
            const result = loadFallback();
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            const result = loadWithDtraceProvider(function () {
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
});
