const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function loadWithDtraceProvider(behaviour) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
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
            provider = loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function');
                }
            );
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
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

        it('nextId returns incrementing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let probeObjs;
        let provider;

        beforeEach(function () {
            probeObjs = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.stub() };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            const count = fakeProvider.addProbe.callCount;
            assert.ok(count > 0);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, count);
            fakeProvider.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.args[0], names[i]);
                assert.ok(call.args.length > 1);
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes by name', function () {
            const names = Object.keys(provider._rstfy_probes);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjs[i]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds nextId which increments', function () {
            const a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });
    });
});
