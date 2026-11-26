const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehaviour) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehaviour();
        }
        return origLoad.apply(this, arguments);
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

        it('exports a fallback provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof provider[k], 'function', k);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                provider._rstfy_probes[n].fire();
            });
        });

        it('nextId returns increasing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider, adds probes and enables it', function () {
            const probeObjs = [];
            const fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            const create = sinon.stub().returns(fakeProvider);

            const provider = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(provider, fakeProvider);
            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');

            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.ok(fakeProvider.enable.calledOnce);

            // enable is called after all probes were added
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));

            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);

            fakeProvider.addProbe.getCalls().forEach(function (call, i) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    probeObjs[i]);
                // remaining args are probe argument types
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('adds nextId to the provider', function () {
            const fakeProvider = {
                addProbe: function () { return { fire: function () {} }; },
                enable: sinon.spy()
            };
            const provider = loadFresh(function () {
                return { createDTraceProvider: function () {
                    return fakeProvider;
                } };
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
