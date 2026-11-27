const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let origLoad;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function stubDtraceProvider(impl) {
        origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        clearCache();
    });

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
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = require('../lib/dtrace.js');
        });

        it('returns a fallback provider with no-op methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let probeObjs;

        beforeEach(function () {
            probeObjs = [];
            mockProvider = {
                enable: sinon.spy(),
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probeObjs.push(p);
                    return p;
                })
            };
            createStub = sinon.stub().returns(mockProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            const provider = require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            const provider = require('../lib/dtrace.js');
            const calls = mockProvider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (c, i) {
                const name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name], probeObjs[i]);
                // remaining args are the probe argument types
                assert.ok(c.args.length > 1);
                assert.strictEqual(c.thisValue, mockProvider);
            });
        });

        it('enables the provider exactly once, after probes are added', function () {
            require('../lib/dtrace.js');
            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                )
            );
        });

        it('adds nextId which increments', function () {
            const provider = require('../lib/dtrace.js');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on a second require', function () {
            const a = require('../lib/dtrace.js');
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.ok(createStub.calledOnce);
            assert.ok(mockProvider.enable.calledOnce);
        });
    });
});
