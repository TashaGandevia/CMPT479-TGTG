const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    let loadStub;
    let originalCache;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Loads lib/dtrace.js freshly. If `fake` is null, requiring
    // 'dtrace-provider' throws; otherwise it returns `fake`.
    function loadFresh(fake) {
        clearCache();
        const origLoad = loadStub.wrappedMethod;
        loadStub.callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fake === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fake;
            }
            return origLoad.apply(this, arguments);
        });
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        return {
            provider: provider,
            dtrace: {
                createDTraceProvider: sinon.spy(function () {
                    return provider;
                })
            }
        };
    }

    beforeEach(function () {
        originalCache = require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load');
    });

    afterEach(function () {
        loadStub.restore();
        clearCache();
        if (originalCache) {
            require.cache[DTRACE_PATH] = originalCache;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a no-op fallback provider', function () {
            const p = loadFresh(null);
            assert.strictEqual(typeof p, 'object');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('registers probes each with a fire function', function () {
            const p = loadFresh(null);
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
                // should not throw
                p._rstfy_probes[n].fire();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = loadFresh(null);
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(p.enable(), undefined);
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            const f = makeFakeDtrace();
            const p = loadFresh(f.dtrace);
            assert.strictEqual(p, f.provider);
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0], 'restify');
        });

        it('adds each probe with name first and stores it', function () {
            const f = makeFakeDtrace();
            const p = loadFresh(f.dtrace);
            const calls = f.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
            calls.forEach(function (c) {
                const name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(p._rstfy_probes[name],
                    c.returnValue);
                assert.ok(c.calledOn(f.provider));
            });
        });

        it('enables the provider once, after probes are added', function () {
            const f = makeFakeDtrace();
            loadFresh(f.dtrace);
            assert.ok(f.provider.enable.calledOnce);
            assert.ok(f.provider.enable.calledAfter(
                f.provider.addProbe.lastCall));
        });

        it('falls back when createDTraceProvider throws', function () {
            const dtrace = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            const p = loadFresh(dtrace);
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(typeof p.addProbe('a').fire, 'function');
        });
    });

    describe('nextId', function () {
        it('starts at 1 and increments by 1', function () {
            const p = loadFresh(null);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('is shared via the module-level provider', function () {
            const p = loadFresh(null);
            p.nextId();
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, p);
            assert.strictEqual(again.nextId(), 2);
        });

        it('restarts counting on a fresh module load', function () {
            const p1 = loadFresh(null);
            p1.nextId();
            p1.nextId();
            const p2 = loadFresh(null);
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('singleton behavior', function () {
        it('returns the same provider on repeated require', function () {
            const f = makeFakeDtrace();
            const p = loadFresh(f.dtrace);
            const p2 = require(DTRACE_PATH);
            assert.strictEqual(p, p2);
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
            assert.ok(f.provider.enable.calledOnce);
        });
    });
});
