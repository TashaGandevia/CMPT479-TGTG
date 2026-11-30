const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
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
            enable: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            const fake = makeFakeProvider();
            const create = sinon.stub().returns(fake);
            const result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: () => fake };
            });

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);

            fake.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(call.args[0], names[i]);
                assert.strictEqual(
                    result._rstfy_probes[names[i]],
                    call.returnValue
                );
            });
        });

        it('enables the provider after adding probes', function () {
            const fake = makeFakeProvider();
            loadFresh(function () {
                return { createDTraceProvider: () => fake };
            });

            assert.ok(fake.enable.calledOnce);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds a nextId function', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return { createDTraceProvider: () => fake };
            });
            assert.strictEqual(typeof result.nextId, 'function');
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
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.fire(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const result = loadFallback();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with no-op probes', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting from 1', function () {
            const result = loadFresh(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
