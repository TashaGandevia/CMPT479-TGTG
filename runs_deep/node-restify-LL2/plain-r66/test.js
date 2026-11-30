'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var originalCacheEntry;

    beforeEach(function () {
        originalCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (originalCacheEntry) {
            require.cache[DTRACE_PATH] = originalCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    function loadWith(dtraceBehavior) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
        var result = require('../lib/dtrace.js');
        Module._load = originalLoad;
        return result;
    }

    function loadFallback() {
        return loadWith(function () {
            throw new Error('Cannot find module dtrace-provider');
        });
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is unavailable', function () {
        it('exports a no-op fallback provider', function () {
            var p = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof p[name], 'function', name);
            });
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.disable();
                p.removeProbe();
            });
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
            var p = loadFallback();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            var p = loadFallback();
            assert.ok(p._rstfy_probes);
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
            var p = loadWith(function () {
                return fake.dtrace;
            });
            assert.strictEqual(p, fake.provider);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
        });

        it('adds each probe with its name first and enables once',
            function () {
            var fake = makeFakeDtrace();
            var p = loadWith(function () {
                return fake.dtrace;
            });
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);

            calls.forEach(function (call, i) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.thisValue, fake.provider);
                assert.strictEqual(p._rstfy_probes[name],
                    fake.provider.addProbe.returnValues[i]);
            });
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('enables after adding probes', function () {
            var fake = makeFakeDtrace();
            loadWith(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });
    });

    describe('nextId', function () {
        it('returns sequentially increasing ids starting at 1', function () {
            var p = loadFallback();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('keeps state per module load', function () {
            var p1 = loadFallback();
            p1.nextId();
            p1.nextId();
            var p2 = loadFallback();
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var p1 = loadFallback();
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
        });
    });
});
