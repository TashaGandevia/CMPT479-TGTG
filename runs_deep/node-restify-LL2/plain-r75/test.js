const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadStub;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy(),
                disable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            const provider = loadFresh();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe with its name as first argument', function () {
            const provider = loadFresh();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            const provider = loadFresh();
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once', function () {
            loadFresh();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('enables after all probes were added', function () {
            loadFresh();
            const lastAdd = fakeProvider.addProbe.lastCall;
            assert.ok(fakeProvider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that returns incrementing ids', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const first = loadFresh();
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(createStub.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const provider = loadFresh();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function');
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            const provider = loadFresh();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('provides a working nextId', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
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
            const provider = loadFresh();
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });

    describe('with the real module resolution', function () {
        it('exports an object with nextId and _rstfy_probes', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const id1 = provider.nextId();
            const id2 = provider.nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
