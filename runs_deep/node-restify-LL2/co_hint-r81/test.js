'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;

    function loadFresh(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl(request);
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function throwing() {
        throw new Error('no dtrace-provider');
    }

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('fallback provider (dtrace-provider unavailable)', function () {
        it('returns a no-op provider with the expected API', function () {
            var p = loadFresh(throwing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof p[name], 'function', name);
            });
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            assert.strictEqual(typeof p.addProbe('x').fire, 'function');
        });

        it('registers every probe in _rstfy_probes with a fire()', function () {
            var p = loadFresh(throwing);
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var p = loadFresh(throwing);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('with dtrace-provider available', function () {
        function makeFake() {
            var fake = {};
            fake.probes = [];
            fake.provider = {
                addProbe: sinon.spy(function () {
                    var probe = {
                        fire: function () {},
                        id: fake.probes.length
                    };
                    fake.probes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            fake.createDTraceProvider = sinon.spy(function () {
                return fake.provider;
            });
            return fake;
        }

        it('creates the "restify" provider', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return {createDTraceProvider: fake.createDTraceProvider};
            });
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(p, fake.provider);
        });

        it('adds each probe by name and enables once afterwards', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return {createDTraceProvider: fake.createDTraceProvider};
            });
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (c, i) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(p._rstfy_probes[c.args[0]],
                    fake.probes[i]);
            });
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });

        it('adds nextId to the provider', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return {createDTraceProvider: fake.createDTraceProvider};
            });
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh(throwing);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });
    });

    describe('nextId wraparound', function () {
        it('resets to 1 when ID reaches MAX_INT', function () {
            var src = fs.readFileSync(DTRACE_PATH, 'utf8');
            var re = /(var\s+MAX_INT\s*=)[^;]+;/;
            if (!re.test(src)) {
                return this.skip();
            }
            src = src.replace(re, '$1 3;');
            var mod = {exports: {}};
            var fn = new Function('module', 'exports', 'require', src);
            fn(mod, mod.exports, function (name) {
                if (name === 'dtrace-provider') {
                    throw new Error('missing');
                }
                return require(name);
            });
            var p = mod.exports;
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });
});
