const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;
    let loadStub;

    function loadFresh(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderImpl(request);
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
                .forEach(function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                });
        });

        it('registers probes into _rstfy_probes, each with fire()', function () {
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

        it('stub addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let provider;
        let fakeProvider;
        let createStub;
        let probeObjs;

        beforeEach(function () {
            probeObjs = {};
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    const p = { name: name, fire: sinon.spy() };
                    probeObjs[name] = p;
                    return p;
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.deepStrictEqual(createStub.firstCall.args, ['restify']);
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            const names = fakeProvider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes), names);
            fakeProvider.addProbe.getCalls().forEach(function (c) {
                assert.ok(c.args.length > 1, 'probe has argument types');
                assert.strictEqual(c.thisValue, fakeProvider);
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjs[n]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('enables after all probes are added', function () {
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds nextId which increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on subsequent require', function () {
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, fakeProvider);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
