'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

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

    function loadWith(dtraceLoader) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceLoader();
            }
            return originalLoad.apply(this, arguments);
        };
        var result = require(DTRACE_PATH);
        Module._load = originalLoad;
        return result;
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), name: 'probe' };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var provider = makeFakeProvider();
            var create = sinon.stub().returns(provider);
            var exported = loadWith(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(exported, provider);
        });

        it('registers every probe with its name as first argument', function () {
            var provider = makeFakeProvider();
            var exported = loadWith(function () {
                return { createDTraceProvider: function () { return provider; } };
            });

            assert.ok(provider.addProbe.callCount > 0);
            var names = [];
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                names.push(args[0]);
            });
            assert.deepStrictEqual(Object.keys(exported._rstfy_probes).sort(),
                names.slice().sort());
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            var provider = makeFakeProvider();
            var exported = loadWith(function () {
                return { createDTraceProvider: function () { return provider; } };
            });

            provider.addProbe.args.forEach(function (args, i) {
                var probe = exported._rstfy_probes[args[0]];
                assert.strictEqual(probe, provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var provider = makeFakeProvider();
            loadWith(function () {
                return { createDTraceProvider: function () { return provider; } };
            });

            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(provider.addProbe));
        });

        it('adds a nextId function that returns incrementing ids', function () {
            var provider = makeFakeProvider();
            var exported = loadWith(function () {
                return { createDTraceProvider: function () { return provider; } };
            });

            assert.strictEqual(typeof exported.nextId, 'function');
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var exported = loadFallback();

            assert.ok(exported);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof exported[m], 'function');
                });
            assert.doesNotThrow(function () {
                exported.fire();
                exported.removeProbe();
                exported.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var exported = loadFallback();
            var p = exported.addProbe('x', 'char *');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () { p.fire(); });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var exported = loadFallback();
            var keys = Object.keys(exported._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof exported._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var exported = loadFallback();
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var exported = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof exported.addProbe, 'function');
            assert.strictEqual(typeof exported.nextId, 'function');
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            var first = loadWith(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
