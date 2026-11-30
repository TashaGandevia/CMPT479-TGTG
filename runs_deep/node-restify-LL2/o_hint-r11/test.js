'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var savedCache;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (typeof impl === 'function') {
                    return impl();
                }
                throw new Error('Cannot find module dtrace-provider');
            }
            return originalLoad.apply(this, arguments);
        };
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            mockDtraceProvider(null);
            provider = loadFresh();
        });

        it('returns a no-op provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('no-op methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('nextId returns increasing integers starting at 1', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            created = {};
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            created.createDTraceProvider = sinon.spy(function () {
                return fake;
            });
            mockDtraceProvider(function () {
                return created;
            });
            provider = loadFresh();
        });

        it('creates a provider named restify and returns it', function () {
            assert.ok(created.createDTraceProvider.calledOnce);
            assert.strictEqual(
                created.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            var called = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(called.sort(), names.slice().sort());
            fake.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].probeName, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.enable));
            assert.ok(fake.enable.lastCall.calledAfter(
                fake.addProbe.lastCall));
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            mockDtraceProvider(null);
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId() + 1, second.nextId());
        });
    });
});
