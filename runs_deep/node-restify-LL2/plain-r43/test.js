const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    beforeEach(function () {
        clearCache();
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
        });
    }

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            const provider = require('../lib/dtrace.js');
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds every probe and stores them in _rstfy_probes', function () {
            const provider = require('../lib/dtrace.js');
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, keys.length);

            fakeProvider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(keys.indexOf(name) !== -1);
                assert.strictEqual(provider._rstfy_probes[name].probeName,
                    name);
                // remaining args are the probe argument types
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider after adding probes', function () {
            require('../lib/dtrace.js');
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            const provider = require('../lib/dtrace.js');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same cached provider on repeated require',
            function () {
                const a = require('../lib/dtrace.js');
                const b = require('../lib/dtrace.js');
                assert.strictEqual(a, b);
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
            const provider = require('../lib/dtrace.js');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                const provider = require('../lib/dtrace.js');
                const probe = provider.addProbe('x');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });

        it('populates _rstfy_probes with fireable probes', function () {
            const provider = require('../lib/dtrace.js');
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId that increments from 1', function () {
            const provider = require('../lib/dtrace.js');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same provider on repeated require', function () {
            const a = require('../lib/dtrace.js');
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('uses the fallback provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            const provider = require('../lib/dtrace.js');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
            assert.strictEqual(provider.nextId(), 1);
        });
    });
});
