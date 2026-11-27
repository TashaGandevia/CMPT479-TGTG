'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var savedCache;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var mock = makeMockProvider();
            var create = sinon.spy(function () {
                return mock;
            });
            var result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            var mock = makeMockProvider();
            var result = loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });

            assert.ok(mock.addProbe.callCount > 0);
            assert.ok(result._rstfy_probes);
            var names = mock.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(typeof n, 'string');
                assert.strictEqual(result._rstfy_probes[n],
                    mock.addProbe.returnValues[i]);
            });
            // each probe gets its arg types after the name
            mock.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
            });
        });

        it('enables the provider exactly once', function () {
            var mock = makeMockProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            assert.strictEqual(mock.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            var mock = makeMockProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            assert.ok(mock.enable.calledAfter(
                mock.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var mock = makeMockProvider();
            var result = loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var mock = makeMockProvider();
            var result = loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(mock.enable.callCount, 1);
        });
    });

    describe('with dtrace-provider unavailable', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var result = loadFallback();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });
});
