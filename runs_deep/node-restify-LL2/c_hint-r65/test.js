const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;
    let loadStub;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon
            .stub(Module, '_load')
            .callsFake(function (request) {
                if (request === 'dtrace-provider') {
                    return dtraceBehavior();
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

    describe('with a working dtrace-provider', function () {
        let fakeProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { fire: sinon.spy(), probeName: name };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds every probe and stores them in _rstfy_probes', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);

            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                const probe = provider._rstfy_probes[args[0]];
                assert.strictEqual(probe.probeName, args[0]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider when required again', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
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
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers probes with fire functions', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the cached provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });
});
