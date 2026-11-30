const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        const dtraceModule = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, module: dtraceModule };
    }

    // Load a fresh copy of lib/dtrace.js with 'dtrace-provider' either faked
    // or throwing on require.
    function loadFresh(fakeModule) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeModule) {
                    return fakeModule;
                }
                throw new Error('Cannot find module dtrace-provider');
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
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

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.module);
            assert.strictEqual(result, fake.provider);
            assert.strictEqual(fake.module.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.module.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('registers every probe, name first, and stores them', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.module);
            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.provider.addProbe.callCount
            );
            fake.provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                const name = call.args[0];
                assert.ok(result._rstfy_probes.hasOwnProperty(name));
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
                assert.strictEqual(call.thisValue, fake.provider);
            });
        });

        it('enables the provider once, after adding probes', function () {
            const fake = makeFakeDtrace();
            loadFresh(fake.module);
            assert.strictEqual(fake.provider.enable.callCount, 1);
            const lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that increments from 1', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.module);
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadFresh(null);
            const probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            const result = loadFresh(null);
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('provides nextId incrementing from 1', function () {
            const result = loadFresh(null);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('registers the same probe names as the dtrace-provider path', function () {
            const fake = makeFakeDtrace();
            const withDtrace = loadFresh(fake.module);
            const namesA = Object.keys(withDtrace._rstfy_probes).sort();
            const without = loadFresh(null);
            const namesB = Object.keys(without._rstfy_probes).sort();
            assert.deepStrictEqual(namesB, namesA);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(null);
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
