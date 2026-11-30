const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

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

    // Loads a fresh copy of lib/dtrace.js with 'dtrace-provider' replaced.
    function loadFresh(dtraceImpl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceImpl instanceof Error) {
                    throw dtraceImpl;
                }
                return dtraceImpl;
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
        const result = require(DTRACE_PATH);
        Module._load = originalLoad;
        return result;
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadFresh(new Error('Cannot find module'));

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            const provider = loadFresh(new Error('nope'));
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            const provider = loadFresh(new Error('nope'));
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function producing increasing ids', function () {
            const provider = loadFresh(new Error('nope'));
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let fakeDtrace;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                fire: sinon.spy()
            };
            fakeDtrace = {
                createDTraceProvider: sinon.stub().returns(fakeProvider)
            };
        });

        it('creates a provider named "restify"', function () {
            const provider = loadFresh(fakeDtrace);
            assert.ok(fakeDtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fakeDtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            const provider = loadFresh(fakeDtrace);
            assert.ok(fakeProvider.addProbe.callCount > 0);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);

            fakeProvider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(name in provider._rstfy_probes);
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                loadFresh(fakeDtrace);
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(
                    fakeProvider.addProbe.lastCall.calledBefore(
                        fakeProvider.enable.firstCall
                    )
                );
            });

        it('attaches nextId to the provider', function () {
            const provider = loadFresh(fakeDtrace);
            const a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(new Error('nope'));
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('shares id state across requires', function () {
            const first = loadFresh(new Error('nope'));
            const a = first.nextId();
            const b = require(DTRACE_PATH).nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
