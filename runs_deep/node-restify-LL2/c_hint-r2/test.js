const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeLoader) {
    const originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];
    const stub = sinon.stub(Module, '_load').callsFake(function () {
        if (arguments[0] === 'dtrace-provider') {
            return fakeLoader();
        }
        return originalLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let provider;
        let returnedProbes;

        beforeEach(function () {
            returnedProbes = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.stub() };
                    returnedProbes.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const calls = fakeProvider.addProbe.getCalls();
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (call, i) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    returnedProbes[i]
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('module not found');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that have fire', function () {
            const probes = provider._rstfy_probes;
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('provides nextId starting from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated requires', function () {
            const a = loadFresh(function () {
                throw new Error('nope');
            });
            // loadFresh clears the cache, so load normally twice here
            const first = loadFresh(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(a, first);

            Module._load && Module._load.restore && Module._load.restore();
            delete require.cache[DTRACE_PATH];
            const x = require(DTRACE_PATH);
            const y = require(DTRACE_PATH);
            assert.strictEqual(x, y);
        });
    });
});
