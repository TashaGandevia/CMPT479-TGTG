const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let origLoad;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return origLoad.apply(Module, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function (name) {
                const probe = { name: name, fire: sinon.spy() };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy()
        };
        const fake = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { fake: fake, provider: provider, probes: probes };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                provider._rstfy_probes[n].fire();
            });
        });

        it('addProbe on the stub returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('defines nextId which increments sequentially', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let ctx;
        let provider;

        beforeEach(function () {
            ctx = makeFakeDtrace();
            provider = loadFresh(function () {
                return ctx.fake;
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(ctx.fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                ctx.fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, ctx.provider);
        });

        it('adds each probe by name and stores it in _rstfy_probes',
            function () {
                const calls = ctx.provider.addProbe.getCalls();
                assert.ok(calls.length > 0);
                assert.strictEqual(
                    Object.keys(provider._rstfy_probes).length,
                    calls.length
                );
                calls.forEach(function (call) {
                    const name = call.args[0];
                    assert.strictEqual(typeof name, 'string');
                    assert.strictEqual(provider._rstfy_probes[name],
                        call.returnValue);
                    // remaining args are probe argument type descriptors
                    call.args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
            });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.strictEqual(ctx.provider.enable.callCount, 1);
                const lastAdd = ctx.provider.addProbe.lastCall;
                assert.ok(ctx.provider.enable.calledAfter(lastAdd));
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const first = provider.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on subsequent require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(ctx.fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(ctx.provider.enable.callCount, 1);
        });
    });
});
