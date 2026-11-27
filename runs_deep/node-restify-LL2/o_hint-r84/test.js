'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(fakeDtrace, shouldThrow) {
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (shouldThrow) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return fakeDtrace;
        }
        return origLoad.apply(this, arguments);
    });
    delete require.cache[DTRACE_PATH];
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('with a working dtrace-provider', function () {
        var provider;
        var fake;
        var created;
        var probes;

        beforeEach(function () {
            probes = [];
            created = {
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            fake = {
                createDTraceProvider: sinon.spy(function () {
                    return created;
                })
            };
            provider = freshLoad(fake, false);
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
        });

        it('returns the created provider', function () {
            assert.strictEqual(provider, created);
        });

        it('registers every probe with name first', function () {
            assert.ok(created.addProbe.callCount > 0);
            created.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probes in _rstfy_probes by name', function () {
            var names = created.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], probes[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(created.enable.callCount, 1);
            assert.ok(created.enable.calledAfter(
                created.addProbe.lastCall));
        });

        it('adds a nextId function returning incrementing ints', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(null, true);
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('real module load', function () {
        it('exports a provider with probes and nextId', function () {
            delete require.cache[DTRACE_PATH];
            var p = require(DTRACE_PATH);
            assert.ok(p);
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(typeof p.enable, 'function');
        });
    });
});
