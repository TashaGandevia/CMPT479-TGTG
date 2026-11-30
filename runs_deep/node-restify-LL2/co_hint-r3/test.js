const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let origLoad;

    function loadFresh(dtraceImpl) {
        delete require.cache[MODULE_PATH];
        origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl(request);
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(MODULE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, dtrace: dtrace };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates provider named restify and returns it', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(function () {
                return f.dtrace;
            });
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, f.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(function () {
                return f.dtrace;
            });
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(f.provider.addProbe.callCount, names.length);
            f.provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider once, after probes are added', function () {
            const f = makeFakeDtrace();
            loadFresh(function () {
                return f.dtrace;
            });
            assert.ok(f.provider.enable.calledOnce);
            assert.ok(f.provider.enable.calledAfter(f.provider.addProbe));
        });

        it('adds a nextId function that returns increasing ids', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(function () {
                return f.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            const f = makeFakeDtrace();
            const first = loadFresh(function () {
                return f.dtrace;
            });
            const second = require(MODULE_PATH);
            assert.strictEqual(first, second);
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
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
            assert.doesNotThrow(function () {
                result.fire();
                result.removeProbe();
                result.disable();
            });
        });

        it('registers no-op probes with a fire function', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                const probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('still provides nextId', function () {
            const result = loadFallback();
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(b, a + 1);
        });

        it('also falls back if createDTraceProvider throws', function () {
            const result = loadFresh(function () {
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
