'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(providerBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load', function (request) {
            if (request === 'dtrace-provider') {
                return providerBehavior();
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

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var provider;
        var created;

        beforeEach(function () {
            created = 0;
            mock = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            provider = loadFresh(function () {
                return {
                    createDTraceProvider: function (name) {
                        created++;
                        assert.strictEqual(name, 'restify');
                        return mock;
                    }
                };
            });
        });

        it('uses the provider created by dtrace-provider', function () {
            assert.strictEqual(created, 1);
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name as first argument', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(mock.addProbe.callCount, keys.length);
            mock.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(keys.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1);
            });
        });

        it('stores returned probes by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (k) {
                assert.strictEqual(provider._rstfy_probes[k].name, k);
            });
        });

        it('enables the provider once, after probes are added', function () {
            assert.ok(mock.enable.calledOnce);
            assert.ok(mock.enable.calledAfter(mock.addProbe));
        });

        it('adds nextId which increments', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('does not recreate the provider on a second require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(created, 1);
            assert.ok(mock.enable.calledOnce);
        });
    });
});
