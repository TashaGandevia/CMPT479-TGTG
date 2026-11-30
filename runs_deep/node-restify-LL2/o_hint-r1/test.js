'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    var originalLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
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
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('registers probes in _rstfy_probes with fire functions', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('adds a nextId function that returns incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name first and stores it', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, mockProvider.addProbe.callCount);

            mockProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1, 'probe types are passed');
                assert.ok(provider._rstfy_probes[args[0]]);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('enables the provider once after adding probes', function () {
            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe.lastCall.spy || mockProvider.addProbe));
        });

        it('attaches nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate the provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
