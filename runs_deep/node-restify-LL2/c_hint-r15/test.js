'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var savedCacheEntry;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { fire: sinon.spy(), probeName: name };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        var lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.lib;
            });

            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes',
            function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.lib;
            });

            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.provider.addProbe.callCount
            );

            fake.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length >= 1);
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            var fake = makeFakeProvider();
            loadWithDtraceProvider(function () {
                return fake.lib;
            });

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function returning increasing ids', function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.lib;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on subsequent requires',
            function () {
            var fake = makeFakeProvider();
            var first = loadWithDtraceProvider(function () {
                return fake.lib;
            });
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFallback();

            assert.strictEqual(typeof result, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
        });

        it('falls back when createDTraceProvider throws', function () {
            var result = loadWithDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
        });

        it('populates _rstfy_probes with probes that have fire()',
            function () {
            var result = loadFallback();
            var names = Object.keys(result._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {
                        return [];
                    });
                });
            });
        });

        it('no-op methods do not throw', function () {
            var result = loadFallback();

            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('provides a working nextId', function () {
            var result = loadFallback();

            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });
});
