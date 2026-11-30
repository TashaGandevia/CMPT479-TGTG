const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let origLoad;

    function loadFresh(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceProviderImpl instanceof Error) {
                    throw dtraceProviderImpl;
                }
                return dtraceProviderImpl;
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadFresh(new Error('Cannot find module'));
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with fire functions in _rstfy_probes', function () {
            const provider = loadFresh(new Error('nope'));
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            const provider = loadFresh(new Error('nope'));
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            const probes = [];
            const fake = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            const mod = {
                createDTraceProvider: sinon.spy(function () {
                    return fake;
                })
            };
            return { fake: fake, mod: mod, probes: probes };
        }

        it('creates a provider named restify and returns it', function () {
            const f = makeFake();
            const provider = loadFresh(f.mod);
            assert.strictEqual(provider, f.fake);
            assert.ok(f.mod.createDTraceProvider.calledOnce);
            assert.strictEqual(f.mod.createDTraceProvider.firstCall.args[0], 'restify');
        });

        it('adds each probe with its name first and stores the result', function () {
            const f = makeFake();
            const provider = loadFresh(f.mod);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(f.fake.addProbe.callCount, names.length);
            f.fake.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(call.thisValue, f.fake);
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(provider._rstfy_probes[call.args[0]], f.probes[i]);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            const f = makeFake();
            loadFresh(f.mod);
            assert.ok(f.fake.enable.calledOnce);
            assert.ok(f.fake.enable.calledAfter(f.fake.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns increasing integers starting at 1', function () {
            const provider = loadFresh(new Error('nope'));
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('keeps ids independent across fresh module loads', function () {
            const p1 = loadFresh(new Error('nope'));
            p1.nextId();
            p1.nextId();
            const p2 = loadFresh(new Error('nope'));
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const p1 = loadFresh(new Error('nope'));
            const p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
        });
    });
});
