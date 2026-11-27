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

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        let provider;
        let fake;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            fake.createDTraceProvider = sinon.spy(function () {
                return fake.providerObj;
            });
            fake.providerObj = {
                addProbe: fake.addProbe,
                enable: fake.enable
            };
            provider = loadFresh(function () {
                return fake;
            });
        });

        it('creates the provider named restify', function () {
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake.providerObj);
        });

        it('adds each probe with its name as first argument and enables once', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(fake.enable.calledOnce);
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fake.providerObj);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            const probes = provider._rstfy_probes;
            assert.strictEqual(Object.keys(probes).length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(probes[name].probeName, name);
            });
        });

        it('adds nextId which returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all probes with fire functions', function () {
            const probes = provider._rstfy_probes;
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('provides nextId that increments', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('missing');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
