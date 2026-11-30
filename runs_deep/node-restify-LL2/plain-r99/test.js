const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const originalLoad = Module._load;

    function loadFresh(behaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { probeName: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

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

        it('exports a no-op provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider.createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;
        let provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('returns the created provider object', function () {
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name followed by its argument types',
            function () {
                assert.ok(fake.addProbe.callCount > 0);
                fake.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    assert.ok(args.length > 1);
                    args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
            });

        it('stores the probes returned by addProbe by name', function () {
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args, i) {
                const name = args[0];
                assert.strictEqual(provider._rstfy_probes[name],
                    fake.addProbe.returnValues[i]);
            });
        });

        it('enables the provider once, after adding all probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ?
                    fake.addProbe.lastCall : fake.addProbe));
        });

        it('adds nextId which increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('nope');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            const id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
