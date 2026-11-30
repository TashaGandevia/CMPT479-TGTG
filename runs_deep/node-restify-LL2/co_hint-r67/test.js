'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWithProvider(impl) {
        clearCache();
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeFake() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, mod: mod, probes: probes };
    }

    afterEach(function () {
        Module._load = origLoad;
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        it('creates provider named restify and returns it', function () {
            var fake = makeFake();
            var result = loadWithProvider(function () {
                return fake.mod;
            });
            assert.strictEqual(result, fake.provider);
            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.mod.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('registers every probe with name as first argument', function () {
            var fake = makeFake();
            var result = loadWithProvider(function () {
                return fake.mod;
            });
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n], fake.probes[i]);
            });
            // addProbe called with provider as this
            assert.ok(fake.provider.addProbe.alwaysCalledOn(fake.provider));
        });

        it('enables the provider exactly once, after probes added', function () {
            var fake = makeFake();
            loadWithProvider(function () {
                return fake.mod;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function producing incrementing ids', function () {
            var fake = makeFake();
            var result = loadWithProvider(function () {
                return fake.mod;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var result = loadWithProvider(function () {
                return fake.mod;
            });
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        function loadFailing() {
            return loadWithProvider(function () {
                throw new Error('no dtrace');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFailing();
            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadFailing();
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFailing();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var result = loadFailing();
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to a no-op provider', function () {
            var result = loadWithProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
