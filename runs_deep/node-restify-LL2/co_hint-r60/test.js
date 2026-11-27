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
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, dtrace: dtrace };
    }

    describe('with a working dtrace-provider', function () {
        it('creates the provider named "restify" and returns it', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(() => fake.dtrace);

            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(() => fake.dtrace);

            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.provider.addProbe.callCount
            );

            fake.provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(
                    Object.prototype.hasOwnProperty.call(
                        result._rstfy_probes,
                        name
                    )
                );
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(call.returnValue.name, name);
                // remaining args are probe argument type descriptors
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            const fake = makeFakeProvider();
            loadWithDtraceProvider(() => fake.dtrace);

            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(() => fake.dtrace);

            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on repeated require', function () {
            const fake = makeFakeProvider();
            const first = loadWithDtraceProvider(() => fake.dtrace);
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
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

            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(() => result.fire());
            assert.doesNotThrow(() => result.disable());
            assert.doesNotThrow(() => result.removeProbe());
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            const result = loadFallback();
            const probe = result.addProbe('x');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(() => probe.fire());
        });

        it('populates _rstfy_probes with probe objects that can fire', function () {
            const result = loadFallback();

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof result._rstfy_probes[n].fire,
                    'function'
                );
                assert.doesNotThrow(() => result._rstfy_probes[n].fire());
            });
        });

        it('still provides nextId', function () {
            const result = loadFallback();

            assert.strictEqual(typeof result.nextId, 'function');
            const first = result.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('uses fallback if createDTraceProvider throws', function () {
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
