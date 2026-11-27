'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

/**
 * Loads a fresh copy of lib/dtrace.js, with 'dtrace-provider' replaced by
 * either a fake module or a thrown error.
 */
function loadFresh(opts) {
    opts = opts || {};
    var originalLoad = Module._load;

    delete require.cache[DTRACE_PATH];

    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (opts.fakeDtrace) {
                return opts.fakeDtrace;
            }
            throw new Error('Cannot find module dtrace-provider');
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
    return { provider: provider, dtrace: dtrace };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a fallback provider with the stub API', function () {
            var provider = loadFresh();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof provider[k], 'function', k);
            });
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
        });

        it('registers probes that each have a fire function', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function', n);
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and exports it', function () {
            var fake = makeFake();
            var provider = loadFresh({ fakeDtrace: fake.dtrace });
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var fake = makeFake();
            var provider = loadFresh({ fakeDtrace: fake.dtrace });
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length, calls.length);

            calls.forEach(function (c) {
                var name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(c.args.length > 1, 'probe has argument types');
                assert.strictEqual(c.thisValue, fake.provider);
                assert.strictEqual(
                    provider._rstfy_probes[name], c.returnValue);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFake();
            loadFresh({ fakeDtrace: fake.dtrace });
            assert.strictEqual(fake.provider.enable.callCount, 1);
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('is added to the provider returned by dtrace-provider', function () {
            var fake = makeFake();
            var provider = loadFresh({ fakeDtrace: fake.dtrace });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
        });

        it('counters are independent across fresh loads', function () {
            var a = loadFresh();
            a.nextId();
            a.nextId();
            var b = loadFresh();
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh();
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
