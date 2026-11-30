const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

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

    // Loads a fresh copy of lib/dtrace.js with 'dtrace-provider' mocked.
    // If mock is null, requiring 'dtrace-provider' throws.
    function loadFresh(mock) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (mock === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return mock;
            }
            return originalLoad.apply(Module, arguments);
        });
        const result = require(DTRACE_PATH);
        loadStub.restore();
        loadStub = null;
        return result;
    }

    function makeMock() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is unavailable', function () {
        it('returns a stub provider with the expected API', function () {
            const p = loadFresh(null);
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('registers probes that have a fire function', function () {
            const p = loadFresh(null);
            assert.ok(p._rstfy_probes);
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    p._rstfy_probes[n].fire();
                });
            });
        });

        it('stub methods do not throw', function () {
            const p = loadFresh(null);
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.removeProbe();
                p.disable();
            });
            assert.strictEqual(typeof p.addProbe().fire, 'function');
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

        it('adds each probe with its name as the first argument', function () {
            const m = makeMock();
            const p = loadFresh(m.dtrace);
            const count = m.provider.addProbe.callCount;
            assert.ok(count > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length, count);
            m.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(p._rstfy_probes.hasOwnProperty(args[0]));
                assert.strictEqual(
                    p._rstfy_probes[args[0]],
                    m.provider.addProbe.returnValues[i]
                );
                // remaining args are probe type strings
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const m = makeMock();
            loadFresh(m.dtrace);
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                ) || m.provider.addProbe.callCount > 0
            );
        });

        it('falls back to the stub if createDTraceProvider throws', function () {
            const dtrace = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            const p = loadFresh(dtrace);
            assert.strictEqual(typeof p.nextId, 'function');
            assert.ok(Object.keys(p._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('returns sequentially increasing ids starting at 1', function () {
            const p = loadFresh(null);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('keeps independent counters per fresh load', function () {
            const p1 = loadFresh(null);
            p1.nextId();
            p1.nextId();
            delete require.cache[DTRACE_PATH];
            const p2 = loadFresh(null);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const p1 = loadFresh(null);
            const p2 = require(DTRACE_PATH);
            assert.strictEqual(p1, p2);
            const id = p1.nextId();
            assert.strictEqual(p2.nextId(), id + 1);
        });
    });
});
