const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(providerBehavior) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeMockProvider() {
    const probes = [];
    const provider = {
        addProbe: sinon.spy(function () {
            const probe = { fire: sinon.spy() };
            probes.push(probe);
            return probe;
        }),
        enable: sinon.spy(),
        fire: sinon.spy(),
        removeProbe: sinon.spy(),
        disable: sinon.spy()
    };
    return { provider, probes };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            const m = makeMockProvider();
            const create = sinon.stub().returns(m.provider);
            const result = freshLoad(function () {
                return { createDTraceProvider: create };
            });
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe, enables the provider once', function () {
            const m = makeMockProvider();
            const result = freshLoad(function () {
                return { createDTraceProvider: () => m.provider };
            });
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.provider.addProbe.callCount, names.length);
            assert.strictEqual(m.provider.enable.callCount, 1);

            const calledNames = m.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames.slice().sort(),
                names.slice().sort());
            calledNames.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
        });

        it('stores the probe returned by addProbe under its name', function () {
            const m = makeMockProvider();
            const result = freshLoad(function () {
                return { createDTraceProvider: () => m.provider };
            });
            m.provider.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(result._rstfy_probes[a[0]], m.probes[i]);
            });
        });

        it('calls addProbe with the provider as `this`', function () {
            const m = makeMockProvider();
            freshLoad(function () {
                return { createDTraceProvider: () => m.provider };
            });
            m.provider.addProbe.thisValues.forEach(function (t) {
                assert.strictEqual(t, m.provider);
            });
        });

        it('adds a nextId function that increments from 1', function () {
            const m = makeMockProvider();
            const result = freshLoad(function () {
                return { createDTraceProvider: () => m.provider };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('does not throw and returns a stub provider', function () {
            const result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof result[k], 'function', k);
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire();
                });
            });
        });

        it('stub addProbe returns a new object with fire', function () {
            const result = loadFallback();
            const p1 = result.addProbe('x');
            const p2 = result.addProbe('y');
            assert.strictEqual(typeof p1.fire, 'function');
            assert.notStrictEqual(p1, p2);
        });

        it('stub methods are harmless no-ops', function () {
            const result = loadFallback();
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('nextId increments sequentially', function () {
            const result = loadFallback();
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the stub provider', function () {
            const result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const m = makeMockProvider();
            const first = freshLoad(function () {
                return { createDTraceProvider: () => m.provider };
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });
    });
});
