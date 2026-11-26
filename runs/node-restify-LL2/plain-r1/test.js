const assert = require('assert');
const Module = require('module');

describe('lib/dtrace.js exportStaticProvider', function () {
    const modulePath = require.resolve('../lib/dtrace.js');
    const originalLoad = Module._load;

    function loadFresh(dtraceImpl) {
        delete require.cache[modulePath];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeProvider() {
        const calls = { addProbe: [], enable: 0, create: [] };
        const provider = {
            addProbe: function () {
                const args = Array.prototype.slice.call(arguments);
                calls.addProbe.push(args);
                return { name: args[0], fire: function () {} };
            },
            enable: function () {
                calls.enable++;
            },
            fire: function () {},
            removeProbe: function () {},
            disable: function () {}
        };
        return { provider: provider, calls: calls };
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[modulePath];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and returns it', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return {
                    createDTraceProvider: function (name) {
                        fake.calls.create.push(name);
                        return fake.provider;
                    }
                };
            });

            assert.deepStrictEqual(fake.calls.create, ['restify']);
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: function () { return fake.provider; } };
            });

            assert.ok(fake.calls.addProbe.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.calls.addProbe.length
            );
            fake.calls.addProbe.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(result._rstfy_probes[args[0]]);
                assert.strictEqual(result._rstfy_probes[args[0]].name, args[0]);
            });
        });

        it('enables the provider exactly once', function () {
            const fake = makeFakeProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return fake.provider; } };
            });
            assert.strictEqual(fake.calls.enable, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: function () { return fake.provider; } };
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
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(function (k) {
                assert.strictEqual(typeof result[k], 'function', k);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.disable();
                result.removeProbe();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire();
                });
            });
        });

        it('provides a working nextId', function () {
            const result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('nope');
            });
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });
    });
});
