const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;

    function loadFresh(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        const origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceImpl === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return dtraceImpl;
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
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
        return { dtrace: dtrace, provider: provider };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);
            assert.strictEqual(f.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, f.provider);
        });

        it('registers probes via addProbe with name first and stores them', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);
            assert.ok(f.provider.addProbe.callCount > 0);
            assert.strictEqual(typeof result._rstfy_probes, 'object');
            const names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, f.provider.addProbe.callCount);

            f.provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(call.thisValue, f.provider);
            });
        });

        it('enables the provider once after all probes are added', function () {
            const f = makeFakeDtrace();
            loadFresh(f.dtrace);
            assert.strictEqual(f.provider.enable.callCount, 1);
            const lastAdd = f.provider.addProbe.lastCall;
            assert.ok(f.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadFresh(null);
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

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadFresh(null);
            const p = result.addProbe('x', 'char *');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            const result = loadFresh(null);
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire();
                });
            });
        });

        it('falls back if createDTraceProvider throws', function () {
            const result = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing integers starting at 1', function () {
            const result = loadFresh(null);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns unique values across many calls', function () {
            const result = loadFresh(null);
            const seen = new Set();
            for (let i = 0; i < 1000; i++) {
                seen.add(result.nextId());
            }
            assert.strictEqual(seen.size, 1000);
        });

        it('keeps independent counters for fresh module loads', function () {
            const a = loadFresh(null);
            a.nextId();
            a.nextId();
            const b = loadFresh(null);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(null);
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
