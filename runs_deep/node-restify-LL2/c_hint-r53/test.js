const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    // Loads a fresh copy of lib/dtrace.js. If `mock` is null, requiring
    // 'dtrace-provider' throws; otherwise it returns the mock.
    function loadFresh(mock) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (!mock) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return mock;
            }
            return originalLoad.apply(this, arguments);
        };
        const result = require('../lib/dtrace.js');
        Module._load = originalLoad;
        return result;
    }

    function makeMock() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const p = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof p[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.removeProbe();
                p.disable();
            });
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            const p = loadFresh(null);
            assert.ok(p._rstfy_probes);
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('exposes nextId', function () {
            const p = loadFresh(null);
            assert.strictEqual(typeof p.nextId, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            const m = makeMock();
            const p = loadFresh(m.dtrace);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(p, m.provider);
        });

        it('adds each probe with its name first and stores the result', function () {
            const m = makeMock();
            const p = loadFresh(m.dtrace);
            assert.ok(m.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(p._rstfy_probes).length,
                m.provider.addProbe.callCount
            );
            m.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                const stored = p._rstfy_probes[args[0]];
                assert.ok(stored);
                assert.strictEqual(stored.name, args[0]);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const m = makeMock();
            loadFresh(m.dtrace);
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(
                m.provider.enable.lastCall.calledAfter(
                    m.provider.addProbe.lastCall
                )
            );
        });

        it('calls addProbe with the provider as this', function () {
            const m = makeMock();
            loadFresh(m.dtrace);
            assert.ok(m.provider.addProbe.alwaysCalledOn(m.provider));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            const p = loadFresh(null);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('returns strictly increasing positive integers', function () {
            const p = loadFresh(null);
            let prev = 0;
            for (let i = 0; i < 1000; i++) {
                const id = p.nextId();
                assert.ok(Number.isInteger(id));
                assert.ok(id > prev);
                prev = id;
            }
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(null);
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('does not re-create the provider on repeated require', function () {
            const m = makeMock();
            loadFresh(m.dtrace);
            require('../lib/dtrace.js');
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });

        it('shares id state across requires', function () {
            const p = loadFresh(null);
            assert.strictEqual(p.nextId(), 1);
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again.nextId(), 2);
        });
    });
});
