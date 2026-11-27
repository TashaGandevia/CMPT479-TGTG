const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    const originalLoad = Module._load;

    function freshLoad(fakeDtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return fakeDtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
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
        let provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with no-op methods', function () {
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

        it('registers probes in _rstfy_probes, each with fire', function () {
            const probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('adds nextId which increments sequentially', function () {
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
        let fakeProvider;
        let createStub;
        let provider;
        let probeObjects;

        beforeEach(function () {
            probeObjects = {};
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    const probe = { name: name, fire: sinon.spy() };
                    probeObjects[name] = probe;
                    return probe;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
        });

        it('exports the created provider', function () {
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with name as first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const names = fakeProvider.addProbe
                .getCalls()
                .map(function (c) {
                    return c.args[0];
                });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjects[n]);
            });
        });

        it('enables the provider once, after probes are added', function () {
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                        ? fakeProvider.addProbe
                        : fakeProvider.addProbe
                )
            );
        });

        it('adds a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
