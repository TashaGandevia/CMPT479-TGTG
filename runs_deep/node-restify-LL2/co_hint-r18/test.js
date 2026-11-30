const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCache;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[MODULE_PATH];
        delete require.cache[MODULE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[MODULE_PATH];
        if (savedCache) {
            require.cache[MODULE_PATH] = savedCache;
        }
    });

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    function loadFresh() {
        delete require.cache[MODULE_PATH];
        return require('../lib/dtrace.js');
    }

    describe('when dtrace-provider is available', function () {
        let provider;
        let createStub;

        beforeEach(function () {
            provider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(provider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify and returns it', function () {
            const result = loadFresh();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers every probe with its name as first argument', function () {
            const result = loadFresh();
            assert.ok(provider.addProbe.callCount > 0);
            const names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, provider.addProbe.callCount);
            provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                assert.strictEqual(
                    result._rstfy_probes[call.args[0]].name,
                    call.args[0]
                );
            });
        });

        it('calls addProbe with the provider as this', function () {
            loadFresh();
            assert.ok(provider.addProbe.alwaysCalledOn(provider));
        });

        it('enables the provider once, after adding probes', function () {
            loadFresh();
            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(provider.addProbe));
        });

        it('adds a nextId function', function () {
            const result = loadFresh();
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const result = loadFresh();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            const result = loadFresh();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                const probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('addProbe of fallback returns a probe with fire', function () {
            const result = loadFresh();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns increasing integers', function () {
            const result = loadFresh();
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same singleton on repeated require', function () {
            const first = loadFresh();
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            const id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });

        it('each fresh load has an independent id counter', function () {
            const first = loadFresh();
            first.nextId();
            first.nextId();
            const second = loadFresh();
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
