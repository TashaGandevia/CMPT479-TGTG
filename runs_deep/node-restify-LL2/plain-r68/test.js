const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    let originalLoad;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(impl) {
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
        });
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
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback provider with no-op methods', function () {
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers a probe for each defined probe name', function () {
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

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshRequire();
        });

        it('creates the provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mockProvider.addProbe.callCount, names.length);
            const called = mockProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(called.sort(), names.slice().sort());
            mockProvider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1, 'probe types are passed');
            });
        });

        it('stores the probes returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].probeName, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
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
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on repeated require', function () {
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(mockProvider.enable.calledOnce);
        });
    });
});
