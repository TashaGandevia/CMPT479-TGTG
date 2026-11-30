const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Load a fresh copy of lib/dtrace.js with 'dtrace-provider' mocked.
    // If `factory` is null, requiring 'dtrace-provider' throws.
    function loadFresh(factory) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (!factory) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return factory;
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMockProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadFresh(null);

            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            const provider = loadFresh(null);
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            const provider = loadFresh(null);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            const mock = makeMockProvider();
            const factory = {
                createDTraceProvider: sinon.stub().returns(mock)
            };
            const provider = loadFresh(factory);

            assert.ok(factory.createDTraceProvider.calledOnce);
            assert.strictEqual(factory.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name first and enables once', function () {
            const mock = makeMockProvider();
            const factory = {
                createDTraceProvider: sinon.stub().returns(mock)
            };
            const provider = loadFresh(factory);

            assert.ok(mock.addProbe.callCount > 0);
            assert.ok(mock.enable.calledOnce);

            const names = mock.addProbe.args.map(function (a) {
                return a[0];
            });
            mock.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1, 'probe args follow the name');
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());

            // each stored probe is what addProbe returned
            mock.addProbe.returnValues.forEach(function (rv, i) {
                assert.strictEqual(provider._rstfy_probes[names[i]], rv);
            });
        });

        it('enables after all probes were added', function () {
            const mock = makeMockProvider();
            const factory = {
                createDTraceProvider: sinon.stub().returns(mock)
            };
            loadFresh(factory);
            assert.ok(mock.enable.calledAfter(
                mock.addProbe.lastCall ?
                    mock.addProbe.lastCall : mock.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns sequentially increasing ids starting at 1', function () {
            const provider = loadFresh(null);
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('is available on a mocked dtrace provider too', function () {
            const mock = makeMockProvider();
            const provider = loadFresh({
                createDTraceProvider: function () {
                    return mock;
                }
            });
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(b, a + 1);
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
