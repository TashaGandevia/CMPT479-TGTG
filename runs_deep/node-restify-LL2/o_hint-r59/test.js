'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var savedCache;

    function freshRequire(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), name: arguments[0] };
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

    describe('with a working dtrace-provider', function () {
        it('creates a provider named "restify" and returns it', function () {
            var f = makeFakeDtrace();
            var result = freshRequire(function () {
                return f.fake;
            });

            assert.ok(f.fake.createDTraceProvider.calledOnce);
            assert.strictEqual(
                f.fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, f.provider);
        });

        it('registers every probe via addProbe and stores them', function () {
            var f = makeFakeDtrace();
            var result = freshRequire(function () {
                return f.fake;
            });

            var calls = f.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (c) {
                var name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(c.thisValue, f.provider);
                assert.ok(result._rstfy_probes[name]);
                assert.strictEqual(result._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            var f = makeFakeDtrace();
            freshRequire(function () {
                return f.fake;
            });

            assert.ok(f.provider.enable.calledOnce);
            assert.ok(
                f.provider.enable.calledAfter(
                    f.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            var f = makeFakeDtrace();
            var result = freshRequire(function () {
                return f.fake;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        function loadFallback() {
            return freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a stub provider with the expected methods', function () {
            var result = loadFallback();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
        });

        it('stub addProbe returns an object with fire', function () {
            var result = loadFallback();
            var probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with stub probes', function () {
            var result = loadFallback();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof result._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('provides a working nextId', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var f = makeFakeDtrace();
            var first = freshRequire(function () {
                return f.fake;
            });
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.ok(f.fake.createDTraceProvider.calledOnce);
            assert.ok(f.provider.enable.calledOnce);
        });
    });
});
