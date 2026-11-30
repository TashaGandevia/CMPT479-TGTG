const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad(dtraceBehaviour) {
    delete require.cache[DTRACE_PATH];
    const originalLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function () {
        if (arguments[0] === 'dtrace-provider') {
            return dtraceBehaviour();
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
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('registers every probe with a fire function', function () {
            const probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                probes[n].fire(function () {});
            });
        });

        it('stub methods do not throw', function () {
            provider.fire();
            provider.enable();
            provider.disable();
            provider.removeProbe();
            assert.strictEqual(typeof provider.addProbe().fire, 'function');
        });

        it('nextId returns sequential increasing ids', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached object on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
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
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('exports the created provider', function () {
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1, 'probe types passed');
            });
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after probes are added', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('attaches a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate the provider on re-require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
