const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function loadFresh(behavior) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behavior();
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

    function makeMockDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function () {
                const probe = { fire: sinon.spy(), args: arguments };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace, provider, probes };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify"', function () {
            const m = makeMockDtrace();
            const result = loadFresh(() => m.dtrace);
            assert.ok(m.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe with its name as first argument', function () {
            const m = makeMockDtrace();
            const result = loadFresh(() => m.dtrace);
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.provider.addProbe.callCount, names.length);
            const calledNames = m.provider.addProbe.args.map((a) => a[0]);
            assert.deepStrictEqual(calledNames.slice().sort(), names.slice().sort());
            m.provider.addProbe.args.forEach(function (a) {
                a.forEach(function (arg) {
                    assert.strictEqual(typeof arg, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            const m = makeMockDtrace();
            const result = loadFresh(() => m.dtrace);
            Object.keys(result._rstfy_probes).forEach(function (name) {
                const idx = m.provider.addProbe.args.findIndex(
                    (a) => a[0] === name
                );
                assert.ok(idx >= 0);
                assert.strictEqual(
                    result._rstfy_probes[name],
                    m.provider.addProbe.returnValues[idx]
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            const m = makeMockDtrace();
            loadFresh(() => m.dtrace);
            assert.ok(m.provider.enable.calledOnce);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                        ? m.provider.addProbe
                        : m.provider.addProbe
                )
            );
        });

        it('adds a nextId function that returns incrementing ids', function () {
            const m = makeMockDtrace();
            const result = loadFresh(() => m.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const p = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof p[fn], 'function');
                }
            );
            assert.doesNotThrow(() => p.fire());
            assert.doesNotThrow(() => p.disable());
            assert.doesNotThrow(() => p.removeProbe());
        });

        it('fallback addProbe returns a probe with a fire function', function () {
            const p = load();
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(() => probe.fire());
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const p = load();
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            const p = load();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('singleton behavior', function () {
        it('returns the same provider on repeated require', function () {
            const m = makeMockDtrace();
            const first = loadFresh(() => m.dtrace);
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(m.dtrace.createDTraceProvider.calledOnce);
            assert.ok(m.provider.enable.calledOnce);
        });
    });
});
