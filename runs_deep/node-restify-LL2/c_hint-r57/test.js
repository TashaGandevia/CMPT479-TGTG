'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(fakeDtraceModule, shouldThrow) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            if (shouldThrow) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return fakeDtraceModule;
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = freshLoad(null, true);

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var provider = freshLoad(null, true);
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            var provider = {
                addProbe: sinon.spy(function addProbe(name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            var fake = {
                createDTraceProvider: sinon.spy(function () {
                    return provider;
                })
            };
            return { fake: fake, provider: provider };
        }

        it('creates a provider named "restify" and returns it', function () {
            var f = makeFake();
            var result = freshLoad(f.fake, false);

            assert.ok(f.fake.createDTraceProvider.calledOnce);
            assert.ok(f.fake.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(result, f.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var f = makeFake();
            var result = freshLoad(f.fake, false);

            var calls = f.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var seen = {};
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                seen[args[0]] = true;
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                Object.keys(seen).sort());
            Object.keys(result._rstfy_probes).forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var f = makeFake();
            freshLoad(f.fake, false);

            assert.ok(f.provider.enable.calledOnce);
            assert.ok(f.provider.enable.calledAfter(
                f.provider.addProbe.lastCall ?
                    f.provider.addProbe : f.provider.enable));
            assert.ok(f.provider.addProbe.lastCall.calledBefore(
                f.provider.enable.lastCall));
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(null, true);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });

    describe('nextId', function () {
        it('returns sequential positive integers starting at 1', function () {
            var provider = freshLoad(null, true);
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();

            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('keeps independent counters per fresh module load', function () {
            var p1 = freshLoad(null, true);
            p1.nextId();
            p1.nextId();
            var p2 = freshLoad(null, true);
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });
});
