const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    const originalLoad = Module._load;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadFresh(function () {
                throw new Error('Cannot find module');
            });

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = loadFresh(function () {
                throw new Error('nope');
            });
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes that each have a fire function', function () {
            const provider = loadFresh(function () {
                throw new Error('nope');
            });
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;

        function load() {
            const probes = [];
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    const probe = { name: name, fire: sinon.stub() };
                    probes.push(probe);
                    return probe;
                }),
                enable: sinon.stub(),
                fire: sinon.stub(),
                removeProbe: sinon.stub(),
                disable: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            const result = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
            return result;
        }

        it('creates a provider named restify and returns it', function () {
            const provider = load();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name followed by its argument types', function () {
            const provider = load();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fakeProvider.addProbe.callCount
            );
        });

        it('stores the probe returned by addProbe under its name', function () {
            const provider = load();
            fakeProvider.addProbe.args.forEach(function (args, i) {
                const name = args[0];
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    fakeProvider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once after adding probes', function () {
            load();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(fakeProvider.addProbe));
        });

        it('nextId returns sequential ids starting at 1', function () {
            const provider = load();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            const provider = load();
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
