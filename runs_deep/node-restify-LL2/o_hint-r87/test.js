const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    let originalLoad;
    let loadStub;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Loads lib/dtrace.js fresh. `behavior` is either a function that is used
    // as the fake `dtrace-provider` module, or an Error to throw.
    function loadFresh(fakeModule) {
        clearCache();
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeModule instanceof Error) {
                    throw fakeModule;
                }
                return fakeModule;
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
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('exports a no-op fallback provider with expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes into _rstfy_probes', function () {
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

        it('exposes nextId that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.stub() };
                }),
                enable: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh({ createDTraceProvider: createStub });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWithExactly('restify'));
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            const calledNames = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames.sort(), names.slice().sort());
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1, 'probe types are passed along');
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('enables after all probes are added', function () {
            const lastAdd = fakeProvider.addProbe.lastCall;
            assert.ok(fakeProvider.enable.calledAfter(lastAdd));
        });

        it('attaches nextId that returns increasing ids', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not recreate the provider on a second require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
