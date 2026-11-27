'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var MODULE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(dtraceBehavior) {
    delete require.cache[MODULE_PATH];
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return originalLoad.apply(this, arguments);
    });
    try {
        return require(MODULE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeProvider() {
    var provider = {
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        fire: sinon.spy()
    };
    return provider;
}

describe('exportStaticProvider', function () {
    afterEach(function () {
        if (Module._load !== originalLoad && Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[MODULE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fake;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe with name followed by arg types', function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores created probes in _rstfy_probes by name', function () {
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    provider._rstfy_probes[n],
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(MODULE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('still populates _rstfy_probes with fire-able probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadFresh(function () {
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
