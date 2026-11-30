const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceLoader) {
    const origLoad = Module._load;
    delete require.cache[MODULE_PATH];
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceLoader();
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(MODULE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with the expected API', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with fire functions', function () {
            assert.ok(provider._rstfy_probes);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                // should not throw
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('nextId returns incrementing integers', function () {
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let probes;
        let provider;

        beforeEach(function () {
            probes = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.stub() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with name followed by its arg types', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const names = fakeProvider.addProbe
                .getCalls()
                .map(function (c) {
                    return c.args[0];
                });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], probes[i]);
            });
        });

        it('enables the provider once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('attaches nextId that increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('missing');
            });
            const second = require(MODULE_PATH);
            assert.strictEqual(first, second);
            const id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
