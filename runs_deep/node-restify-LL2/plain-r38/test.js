const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCache;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function loadWithFailingProvider() {
        return loadWithDtraceProvider(function () {
            throw new Error('no dtrace-provider');
        });
    }

    function makeMockProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        const createDTraceProvider = sinon.spy(function () {
            return provider;
        });
        return { provider, createDTraceProvider };
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const p = loadWithFailingProvider();
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = loadWithFailingProvider();
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            const p = loadWithFailingProvider();
            assert.ok(p._rstfy_probes);
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('exposes nextId that returns incrementing ids starting at 1', function () {
            const p = loadWithFailingProvider();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            const m = makeMockProvider();
            const p = loadWithDtraceProvider(function () {
                return { createDTraceProvider: m.createDTraceProvider };
            });
            assert.strictEqual(m.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(p, m.provider);
        });

        it('adds each probe with its name first and stores the result', function () {
            const m = makeMockProvider();
            const p = loadWithDtraceProvider(function () {
                return { createDTraceProvider: m.createDTraceProvider };
            });
            const calls = m.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length, calls.length);
            calls.forEach(function (c, i) {
                const name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(c.args.length > 1);
                assert.strictEqual(p._rstfy_probes[name], m.provider.addProbe.returnValues[i]);
                assert.ok(m.provider.addProbe.calledOn(m.provider));
            });
        });

        it('enables the provider once, after adding probes', function () {
            const m = makeMockProvider();
            loadWithDtraceProvider(function () {
                return { createDTraceProvider: m.createDTraceProvider };
            });
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(m.provider.enable.calledAfter(m.provider.addProbe.lastCall));
        });

        it('adds nextId to the provider', function () {
            const m = makeMockProvider();
            const p = loadWithDtraceProvider(function () {
                return { createDTraceProvider: m.createDTraceProvider };
            });
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const a = loadWithFailingProvider();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('does not re-initialise the provider on repeated require', function () {
            const m = makeMockProvider();
            loadWithDtraceProvider(function () {
                return { createDTraceProvider: m.createDTraceProvider };
            });
            require('../lib/dtrace.js');
            assert.strictEqual(m.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });
    });
});
