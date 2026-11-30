const assert = require('assert');
const sinon = require('sinon');
const Module = require('module');
const path = require('path');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

function loadWithDtraceProvider(impl) {
    // impl: function(request) -> module or throws
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return impl();
        }
        return origLoad.apply(Module, arguments);
    });
    clearCache();
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        let mockProvider;
        let createStub;
        let provider;
        let probeObjs;

        beforeEach(function () {
            probeObjs = {};
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    const p = { name: name, fire: sinon.spy() };
                    probeObjs[name] = p;
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            mockProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                // remaining args are probe argument type strings
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the created probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, mockProvider.addProbe.callCount);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjs[n]);
            });
        });

        it('enables the provider after adding all probes', function () {
            assert.strictEqual(mockProvider.enable.callCount, 1);
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe.lastCall));
        });

        it('adds a nextId function', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('nextId returns sequentially increasing ids', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same singleton when required again', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        let provider;

        beforeEach(function () {
            provider = loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fireable probes', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds a working nextId', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('registers the same probe names as the dtrace case', function () {
            const fallbackNames = Object.keys(provider._rstfy_probes).sort();

            const addProbe = sinon.spy(function () {
                return { fire: function () {} };
            });
            const real = loadWithDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return { addProbe: addProbe, enable: function () {} };
                    }
                };
            });
            assert.deepStrictEqual(Object.keys(real._rstfy_probes).sort(),
                fallbackNames);
        });
    });
});
