const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadStub;
    let dtraceBehaviour;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehaviour = function () {
            throw new Error('dtrace-provider unavailable');
        };
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        });
    });

    afterEach(function () {
        loadStub.restore();
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with fire functions', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('no-op methods return undefined', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let created;

        beforeEach(function () {
            created = [];
            fake = {
                addProbe: sinon.spy(function (name) {
                    const p = { name: name, fire: sinon.spy() };
                    created.push(p);
                    return p;
                }),
                enable: sinon.spy(),
                fire: sinon.spy()
            };
            dtraceBehaviour = function () {
                return {
                    createDTraceProvider: sinon.spy(function (name) {
                        fake.providerName = name;
                        return fake;
                    })
                };
            };
        });

        it('creates a provider named restify and returns it', function () {
            const provider = loadFresh();
            assert.strictEqual(provider, fake);
            assert.strictEqual(fake.providerName, 'restify');
        });

        it('adds each probe with its name as the first argument', function () {
            const provider = loadFresh();
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(fake.addProbe.callCount, created.length);
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fake);
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                created.length);
        });

        it('enables the provider exactly once after adding probes', function () {
            loadFresh();
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('restarts numbering on a fresh module load', function () {
            let provider = loadFresh();
            provider.nextId();
            provider.nextId();
            provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated requires', function () {
            const a = loadFresh();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('only loads dtrace-provider once per module load', function () {
            loadFresh();
            require('../lib/dtrace.js');
            const calls = loadStub.getCalls().filter(function (c) {
                return c.args[0] === 'dtrace-provider';
            });
            assert.strictEqual(calls.length, 1);
        });
    });
});
