'use strict';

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
            return originalLoad.apply(this, arguments);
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

        it('exports a fallback provider with the no-op API', function () {
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function');
                }
            );
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes in _rstfy_probes, each with a fire function', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                // should not throw
                provider._rstfy_probes[n].fire();
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('fallback methods return undefined and do not throw', function () {
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let provider;
        let probeObjects;

        beforeEach(function () {
            probeObjects = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probeObjects.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshRequire();
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.deepStrictEqual(createStub.firstCall.args, ['restify']);
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes in _rstfy_probes keyed by name', function () {
            const calls = fakeProvider.addProbe.getCalls();
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (call, i) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    probeObjects[i]
                );
            });
        });

        it('enables the provider exactly once, after probes are added', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds a working nextId function', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on a second require', function () {
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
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
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
            assert.strictEqual(provider.nextId(), 1);
        });
    });
});
