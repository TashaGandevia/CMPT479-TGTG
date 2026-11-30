const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    function interceptDtraceProvider(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            interceptDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = loadFresh();
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('stub addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns sequential increasing integers', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {}
            };
            createStub = sinon.stub().returns(mockProvider);
            interceptDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = loadFresh();
        });

        it('creates a provider named "restify" and returns it', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            const names = [];
            mockProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, mockProvider);
                names.push(call.args[0]);
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probes returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(mockProvider.enable.callCount, 1);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('does not re-create the provider on subsequent require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(mockProvider.enable.callCount, 1);
        });
    });
});
