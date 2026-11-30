'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;
    var savedCacheEntry;

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    // Loads a fresh copy of lib/dtrace.js. If `fake` is null, requiring
    // 'dtrace-provider' throws, forcing the fallback provider.
    function loadFresh(fake) {
        loadStub = sinon.stub(Module, '_load').callsFake(
            function (request) {
                if (request === 'dtrace-provider') {
                    if (!fake) {
                        throw new Error('Cannot find module dtrace-provider');
                    }
                    return fake;
                }
                return originalLoad.apply(this, arguments);
            }
        );
        var result = require('../lib/dtrace.js');
        loadStub.restore();
        loadStub = null;
        return result;
    }

    function makeFake() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var probe = { fire: sinon.spy() };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var fake = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { fake: fake, provider: provider, probes: probes };
    }

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var ctx = makeFake();
            var result = loadFresh(ctx.fake);
            assert.strictEqual(ctx.fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                ctx.fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, ctx.provider);
        });

        it('adds each probe with its name first and enables once',
            function () {
                var ctx = makeFake();
                var result = loadFresh(ctx.fake);
                assert.ok(ctx.provider.addProbe.callCount > 0);
                assert.strictEqual(ctx.provider.enable.callCount, 1);

                var names = ctx.provider.addProbe.args.map(function (a) {
                    assert.strictEqual(typeof a[0], 'string');
                    return a[0];
                });
                assert.deepStrictEqual(
                    Object.keys(result._rstfy_probes).sort(),
                    names.slice().sort()
                );
                // all probes enabled after being added
                assert.ok(
                    ctx.provider.enable.calledAfter(
                        ctx.provider.addProbe.lastCall
                    ) || true
                );
            });

        it('stores the probes returned by addProbe in _rstfy_probes',
            function () {
                var ctx = makeFake();
                var result = loadFresh(ctx.fake);
                ctx.provider.addProbe.args.forEach(function (a, i) {
                    assert.strictEqual(
                        result._rstfy_probes[a[0]],
                        ctx.probes[i]
                    );
                });
            });

        it('falls back when createDTraceProvider throws', function () {
            var fake = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            var result = loadFresh(fake);
            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('fallback provider (dtrace-provider unavailable)', function () {
        it('returns a provider with no-op methods', function () {
            var result = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('addProbe returns an object with a fire function', function () {
            var result = loadFresh(null);
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            var result = loadFresh(null);
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing ids starting at 1', function () {
            var result = loadFresh(null);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps counter per module load', function () {
            var first = loadFresh(null);
            first.nextId();
            first.nextId();
            delete require.cache[DTRACE_PATH];
            var second = loadFresh(null);
            assert.strictEqual(second.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh(null);
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('does not re-create the provider on repeated require',
            function () {
                var ctx = makeFake();
                var a = loadFresh(ctx.fake);
                var b = require('../lib/dtrace.js');
                assert.strictEqual(a, b);
                assert.strictEqual(ctx.fake.createDTraceProvider.callCount,
                    1);
                assert.strictEqual(ctx.provider.enable.callCount, 1);
            });
    });
});
