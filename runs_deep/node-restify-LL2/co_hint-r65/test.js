const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithLoader(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler.apply(this, arguments);
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeMockDtrace() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            const m = makeMockDtrace();
            const result = loadWithLoader(function () {
                return m.dtrace;
            });

            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe, stores it, and enables once', function () {
            const m = makeMockDtrace();
            const result = loadWithLoader(function () {
                return m.dtrace;
            });

            assert.ok(m.provider.addProbe.callCount > 0);
            assert.strictEqual(m.provider.enable.callCount, 1);

            const names = m.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );

            m.provider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                // remaining args are probe argument type descriptors
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(result._rstfy_probes[a[0]].name, a[0]);
            });
        });

        it('enables after adding all probes', function () {
            const m = makeMockDtrace();
            loadWithLoader(function () {
                return m.dtrace;
            });
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                )
            );
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        function load() {
            return loadWithLoader(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const p = load();
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = load();
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            const p = load();
            const keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof p._rstfy_probes[k].fire, 'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing ids starting at 1', function () {
            const p = loadWithLoader(function () {
                throw new Error('missing');
            });
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('is available on a real/mock provider too', function () {
            const m = makeMockDtrace();
            const p = loadWithLoader(function () {
                return m.dtrace;
            });
            const a = p.nextId();
            const b = p.nextId();
            assert.strictEqual(b, a + 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const m = makeMockDtrace();
            const first = loadWithLoader(function () {
                return m.dtrace;
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });
    });
});
