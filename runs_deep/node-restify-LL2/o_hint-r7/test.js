'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;

    function loadFresh(fakeDtrace) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (fakeDtrace) {
                    return fakeDtrace;
                }
                throw new Error('dtrace-provider not available');
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFake() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a no-op fallback provider', function () {
            var p = loadFresh(null);
            assert.ok(p);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof p[k], 'function', k);
            });
            assert.strictEqual(typeof p._rstfy_probes, 'object');
        });

        it('registers probes with a fire function', function () {
            var p = loadFresh(null);
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    p._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('fallback methods do not throw', function () {
            var p = loadFresh(null);
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.disable();
                p.removeProbe();
            });
            assert.strictEqual(typeof p.addProbe('x').fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates provider named restify', function () {
            var fake = makeFake();
            var p = loadFresh(fake);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.ok(fake.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(p, fake.provider);
        });

        it('adds each probe with name first and string arg types', function () {
            var fake = makeFake();
            var p = loadFresh(fake);
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(c.thisValue, fake.provider);
            });
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
        });

        it('stores returned probes by name', function () {
            var fake = makeFake();
            var p = loadFresh(fake);
            Object.keys(p._rstfy_probes).forEach(function (n) {
                assert.strictEqual(p._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFake();
            loadFresh(fake);
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing ids', function () {
            var p = loadFresh(null);
            var a = p.nextId();
            var b = p.nextId();
            var c = p.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var p1 = loadFresh(null);
            var p2 = require(DTRACE_PATH);
            assert.strictEqual(p1, p2);
        });
    });
});
