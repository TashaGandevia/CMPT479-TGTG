'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;
    var savedCache;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    // Load a fresh copy of lib/dtrace.js with 'dtrace-provider' intercepted.
    function loadFresh(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeDtrace() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var probe = { fire: sinon.spy() };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probes };
    }

    describe('when dtrace-provider is unavailable', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider with the expected API', function () {
            var p = loadFallback();
            assert.ok(p);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof p[name], 'function', name);
            });
        });

        it('no-op methods do not throw', function () {
            var p = loadFallback();
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.removeProbe();
                p.disable();
            });
        });

        it('addProbe returns an object with a fire function', function () {
            var p = loadFallback();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            var p = loadFallback();
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFakeDtrace();
            var p = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(p, fake.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var fake = makeFakeDtrace();
            var p = loadFresh(function () {
                return fake.dtrace;
            });
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
            calls.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(p._rstfy_probes[args[0]],
                    fake.probes[i]);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });
    });

    describe('nextId', function () {
        it('returns incrementing ids starting at 1', function () {
            var p = loadFresh(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var p1 = loadFresh(function () {
                throw new Error('no dtrace');
            });
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
        });
    });
});
