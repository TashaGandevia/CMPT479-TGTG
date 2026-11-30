const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function loadFresh(providerBehavior) {
    const originalLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior(request);
        }
        return originalLoad.apply(Module, arguments);
    });
    delete require.cache[DTRACE_PATH];
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('exposes nextId that returns increasing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a "restify" provider, adds probes and enables it',
            function () {
                const addProbe = sinon.spy(function () {
                    return { fire: function () {} };
                });
                const enable = sinon.spy();
                const fake = { addProbe: addProbe, enable: enable };
                const create = sinon.stub().returns(fake);

                const provider = loadFresh(function () {
                    return { createDTraceProvider: create };
                });

                assert.strictEqual(provider, fake);
                assert.ok(create.calledOnce);
                assert.strictEqual(create.firstCall.args[0], 'restify');

                assert.ok(addProbe.callCount > 0);
                assert.strictEqual(
                    addProbe.callCount,
                    Object.keys(provider._rstfy_probes).length
                );
                addProbe.getCalls().forEach(function (call) {
                    assert.strictEqual(typeof call.args[0], 'string');
                    assert.ok(call.calledOn(fake));
                    assert.strictEqual(
                        provider._rstfy_probes[call.args[0]],
                        call.returnValue
                    );
                });

                assert.ok(enable.calledOnce);
                assert.ok(enable.calledAfter(addProbe));
                assert.strictEqual(typeof provider.nextId, 'function');
                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
            });

        it('falls back if createDTraceProvider throws', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
