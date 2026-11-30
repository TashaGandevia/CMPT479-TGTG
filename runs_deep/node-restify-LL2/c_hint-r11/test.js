const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const originalLoad = Module._load;

    function freshRequire(dtraceProviderBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehaviour();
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
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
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

        it('adds a nextId function returning increasing ints from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let provider;
        let probesReturned;

        beforeEach(function () {
            probesReturned = {};
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    const probe = { fire: sinon.spy(), name: name };
                    probesReturned[name] = probe;
                    return probe;
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('exports the created provider', function () {
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument and types after', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], probesReturned[n]);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                        ? fakeProvider.addProbe
                        : fakeProvider.addProbe
                )
            );
        });

        it('adds nextId which increments', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-create provider on second require of cached module', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
        });
    });
});
