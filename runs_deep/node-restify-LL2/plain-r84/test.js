const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function () {
                const probe = { fire: sinon.spy() };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace, provider, probes };
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.args[0], names[i]);
                assert.strictEqual(call.thisValue, fake.provider);
                // remaining args describe the probe argument types
                assert.ok(call.args.length > 1);
            });

            names.forEach(function (name, i) {
                assert.strictEqual(result._rstfy_probes[name], fake.probes[i]);
            });
        });

        it('enables the provider exactly once', function () {
            const fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            const fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            const lastAdd =
                fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider with the expected methods', function () {
            const provider = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('addProbe on the fallback returns an object with fire()', function () {
            const provider = loadFallback();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            const provider = loadFallback();
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });
    });

    describe('nextId', function () {
        it('is added to the provider and returns incrementing ids from 1', function () {
            const provider = loadFresh(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('is also added when using dtrace-provider', function () {
            const fake = makeFakeDtrace();
            const provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            const id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
