const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    const originalLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return originalLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('registers probes with fire functions', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire();
                });
            });
        });

        it('addProbe in the fallback returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns sequential increasing integers', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('is cached: requiring again returns the same object', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;
        let provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {},
                removeProbe: function () {},
                disable: function () {}
            };
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds every probe with its name as first argument', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1);
            });
        });

        it('stores the probe returned by addProbe by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('enables after adding all probes', function () {
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds nextId which starts at 1 and increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on subsequent requires',
            function () {
                const again = require(DTRACE_PATH);
                assert.strictEqual(again, provider);
                assert.strictEqual(createStub.callCount, 1);
                assert.strictEqual(fake.enable.callCount, 1);
            });
    });
});
