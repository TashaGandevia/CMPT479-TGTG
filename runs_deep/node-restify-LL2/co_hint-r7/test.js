const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;
    let loadStub;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl(request);
            }
            return originalLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the expected API', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes in _rstfy_probes, each with a fire function', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
                // should not throw
                provider._rstfy_probes[n].fire(function () {
                    return [];
                });
            });
        });

        it('nextId returns sequential increasing ids starting at 1', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('each fresh load has its own id counter', function () {
            let provider = loadFresh();
            provider.nextId();
            provider.nextId();
            provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const a = loadFresh();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let probeObjs;

        beforeEach(function () {
            probeObjs = [];
            mockProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.stub() };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.stub(),
                fire: sinon.stub(),
                removeProbe: sinon.stub(),
                disable: sinon.stub()
            };
            createStub = sinon.stub().returns(mockProvider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and exports it', function () {
            const provider = loadFresh();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe by name with its argument types', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mockProvider.addProbe.callCount, names.length);
            const calledNames = mockProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames, names);
            mockProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probes returned by addProbe', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjs[i]);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            loadFresh();
            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                        ? mockProvider.addProbe
                        : mockProvider.enable
                )
            );
        });

        it('adds nextId to the provider', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on subsequent requires', function () {
            loadFresh();
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
        });
    });
});
