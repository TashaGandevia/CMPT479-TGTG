'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

/**
 * Loads a fresh copy of lib/dtrace.js, with 'dtrace-provider' replaced by
 * either a fake module or a require failure.
 */
function loadFresh(fakeDtrace) {
    var origLoad = Module._load;
    var saved = require.cache[DTRACE_PATH];
    delete require.cache[DTRACE_PATH];

    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace) {
                return fakeDtrace;
            }
            throw new Error('Cannot find module dtrace-provider');
        }
        return origLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (saved) {
            require.cache[DTRACE_PATH] = saved;
        }
    }
}

function makeFakeDtrace() {
    var provider = {
        addProbe: sinon.spy(function addProbe(name) {
            return {name: name, fire: sinon.spy()};
        }),
        enable: sinon.spy()
    };
    return {
        provider: provider,
        createDTraceProvider: sinon.spy(function create() {
            return provider;
        })
    };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    describe('with dtrace-provider available', function () {
        var fake;
        var exported;

        beforeEach(function () {
            fake = makeFakeDtrace();
            exported = loadFresh(fake);
        });

        it('creates the provider named restify and exports it', function () {
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(exported, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
            });
            var names = calls.map(function (a) { return a[0]; });
            // unique names
            assert.strictEqual(new Set(names).size, names.length);
        });

        it('stores returned probes in _rstfy_probes', function () {
            var probes = exported._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(probes).sort(),
                names.slice().sort());
            names.forEach(function (n) {
                assert.strictEqual(probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after all probes were added', function () {
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof exported.nextId, 'function');
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('without dtrace-provider', function () {
        var exported;

        beforeEach(function () {
            exported = loadFresh(null);
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof exported[m], 'function');
                });
            assert.strictEqual(exported.enable(), undefined);
            assert.strictEqual(exported.fire(), undefined);
            assert.strictEqual(exported.removeProbe(), undefined);
            assert.strictEqual(exported.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var probes = exported._rstfy_probes;
            var keys = Object.keys(probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof probes[k].fire, 'function');
            });
        });

        it('provides nextId', function () {
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = require('../lib/dtrace.js');
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(typeof a.nextId, 'function');
        });

        it('keeps separate id counters per fresh load', function () {
            var a = loadFresh(null);
            var b = loadFresh(null);
            assert.notStrictEqual(a, b);
            a.nextId();
            a.nextId();
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
