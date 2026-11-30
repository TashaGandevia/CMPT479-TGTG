const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function loadWith(dtraceBehavior) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        const result = require('../lib/dtrace.js');
        loadStub.restore();
        loadStub = null;
        return result;
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { probeName: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider, dtrace };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            const { provider, dtrace } = makeFakeProvider();
            const result = loadWith(function () {
                return dtrace;
            });

            assert.strictEqual(dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, provider);
        });

        it('adds each probe with its name first and stores it', function () {
            const { provider, dtrace } = makeFakeProvider();
            const result = loadWith(function () {
                return dtrace;
            });

            assert.ok(provider.addProbe.callCount > 0);
            const names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, provider.addProbe.callCount);

            provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(call.thisValue, provider);
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(result._rstfy_probes[name].probeName, name);
            });
        });

        it('enables the provider once, after probes are added', function () {
            const { provider, dtrace } = makeFakeProvider();
            loadWith(function () {
                return dtrace;
            });

            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                )
            );
        });

        it('attaches a nextId function that increments from 1', function () {
            const { dtrace } = makeFakeProvider();
            const result = loadWith(function () {
                return dtrace;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider', function () {
            const result = loadFallback();

            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            const result = loadFallback();

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                const probe = result._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('addProbe on the fallback returns an object with fire', function () {
            const result = loadFallback();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('provides nextId', function () {
            const result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const { dtrace } = makeFakeProvider();
            const first = loadWith(function () {
                return dtrace;
            });
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(dtrace.createDTraceProvider.callCount, 1);
        });
    });
});
