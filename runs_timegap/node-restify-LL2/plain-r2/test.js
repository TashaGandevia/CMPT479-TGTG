const assert = require('assert');
const sinon = require('sinon');
const Module = require('module');
const path = require('path');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const origLoad = Module._load;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider cannot be loaded', function () {
        let provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('registers probes in _rstfy_probes, each with a fire function', function () {
            const probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            assert.ok(names.indexOf('route-done') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {});
                });
            });
        });

        it('fallback no-op methods do not throw and return undefined', function () {
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('adds a nextId function that returns incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('starts ids at 1 on a fresh load', function () {
            assert.strictEqual(provider.nextId(), 1);
        });

        it('returns the same provider on subsequent requires (singleton)', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshRequire();
        });

        it('creates a provider named "restify" and exports it', function () {
            assert.ok(createStub.calledOnce);
            assert.deepStrictEqual(createStub.firstCall.args, ['restify']);
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument followed by types', function () {
            const calls = mockProvider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(call.thisValue, mockProvider);
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            const probes = provider._rstfy_probes;
            const names = mockProvider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(probes).sort(), names.slice().sort());
            names.forEach(function (n) {
                assert.strictEqual(probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after probes are added', function () {
            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                )
            );
        });

        it('attaches nextId that increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('does not re-create the provider when required again', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(mockProvider.enable.calledOnce);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            const provider = freshRequire();
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
