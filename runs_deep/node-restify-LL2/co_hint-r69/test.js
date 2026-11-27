const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;
    let savedCache;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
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
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        const lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib };
    }

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return fake.lib;
            });
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return fake.lib;
            });
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                // remaining args are probe argument types
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(call.thisValue, fake.provider);
            });
        });

        it('enables the provider after adding probes', function () {
            const fake = makeFakeProvider();
            loadWithDtraceProvider(function () {
                return fake.lib;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(fake.provider.addProbe)
            );
        });

        it('adds a nextId function that increments from 1', function () {
            const fake = makeFakeProvider();
            const result = loadWithDtraceProvider(function () {
                return fake.lib;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            const fake = makeFakeProvider();
            const first = loadWithDtraceProvider(function () {
                return fake.lib;
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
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
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                }
            );
        });

        it('creates no-op probes with a fire function', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                const probe = result._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {
                        return [];
                    });
                });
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

        it('does not throw when enable is called again', function () {
            const result = loadFallback();
            assert.doesNotThrow(function () {
                result.enable();
            });
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('also falls back to the no-op provider', function () {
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
