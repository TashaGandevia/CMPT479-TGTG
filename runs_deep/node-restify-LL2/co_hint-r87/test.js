'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function loadFresh(fakeDtrace) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeDtrace instanceof Error) {
                    throw fakeDtrace;
                }
                return fakeDtrace;
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var fake;
        var created;

        beforeEach(function () {
            created = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                })
            };
            fake = {
                createDTraceProvider: sinon.spy(function () {
                    return created;
                })
            };
            provider = loadFresh(fake);
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, created);
        });

        it('adds all probes and records them in _rstfy_probes', function () {
            assert.ok(created.addProbe.callCount > 0);
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                created.addProbe.callCount);
            created.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(name.length > 0);
                assert.strictEqual(provider._rstfy_probes[name],
                    created.addProbe.returnValues[i]);
                assert.strictEqual(provider.addProbe.thisValues[i], provider);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(created.enable.callCount, 1);
        });

        it('adds nextId returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(created.enable.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var a = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('is a singleton across requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });
});
