'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    // Loads lib/dtrace.js fresh, with 'dtrace-provider' replaced by the
    // given factory (or made to throw when factory is null).
    function loadFresh(fakeDtrace) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (!fakeDtrace) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtrace;
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
        var result = require(DTRACE_PATH);
        Module._load = originalLoad;
        return result;
    }

    function makeFakeProvider() {
        var calls = {
            create: [],
            addProbe: [],
            enable: 0
        };
        var provider = {
            addProbe: function () {
                var args = Array.prototype.slice.call(arguments);
                calls.addProbe.push(args);
                return { name: args[0], fire: function () {} };
            },
            enable: function () {
                calls.enable++;
            },
            fire: function () {},
            removeProbe: function () {},
            disable: function () {}
        };
        var fake = {
            createDTraceProvider: function (name) {
                calls.create.push(name);
                return provider;
            }
        };
        return { fake: fake, provider: provider, calls: calls };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var f = makeFakeProvider();
            var result = loadFresh(f.fake);

            assert.deepStrictEqual(f.calls.create, ['restify']);
            assert.strictEqual(result, f.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var f = makeFakeProvider();
            loadFresh(f.fake);

            assert.ok(f.calls.addProbe.length > 0);
            var names = f.calls.addProbe.map(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                return args[0];
            });
            // names unique
            var unique = names.filter(function (n, i) {
                return names.indexOf(n) === i;
            });
            assert.strictEqual(unique.length, names.length);
        });

        it('stores created probes in _rstfy_probes keyed by name',
        function () {
            var f = makeFakeProvider();
            var result = loadFresh(f.fake);

            var keys = Object.keys(result._rstfy_probes);
            assert.strictEqual(keys.length, f.calls.addProbe.length);
            f.calls.addProbe.forEach(function (args) {
                var probe = result._rstfy_probes[args[0]];
                assert.ok(probe);
                assert.strictEqual(probe.name, args[0]);
            });
        });

        it('enables the provider exactly once', function () {
            var f = makeFakeProvider();
            loadFresh(f.fake);
            assert.strictEqual(f.calls.enable, 1);
        });

        it('returns the same provider on repeated require', function () {
            var f = makeFakeProvider();
            var first = loadFresh(f.fake);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(f.calls.create.length, 1);
            assert.strictEqual(f.calls.enable, 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(null);

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
        });

        it('addProbe on fallback returns an object with fire', function () {
            var result = loadFresh(null);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes having fire()', function () {
            var result = loadFresh(null);

            assert.strictEqual(typeof result._rstfy_probes, 'object');
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('uses the same probe names as the real provider path', function () {
            var f = makeFakeProvider();
            var real = loadFresh(f.fake);
            var realKeys = Object.keys(real._rstfy_probes).sort();

            var fallback = loadFresh(null);
            var fallbackKeys = Object.keys(fallback._rstfy_probes).sort();

            assert.deepStrictEqual(fallbackKeys, realKeys);
        });
    });

    describe('nextId', function () {
        it('is added to the provider as a function', function () {
            var result = loadFresh(null);
            assert.strictEqual(typeof result.nextId, 'function');
        });

        it('returns strictly incrementing integers', function () {
            var result = loadFresh(null);
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();

            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('keeps independent counters per fresh module load', function () {
            var first = loadFresh(null);
            first.nextId();
            first.nextId();

            var second = loadFresh(null);
            assert.strictEqual(second.nextId(), 1);
        });

        it('is also added when using the real provider path', function () {
            var f = makeFakeProvider();
            var result = loadFresh(f.fake);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });
});
