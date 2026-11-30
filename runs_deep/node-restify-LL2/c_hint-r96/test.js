'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;
    var originalCacheEntry;

    beforeEach(function () {
        originalLoad = Module._load;
        originalCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (originalCacheEntry) {
            require.cache[DTRACE_PATH] = originalCacheEntry;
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

    describe('when dtrace-provider is available', function () {
        var order;
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            order = [];
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    order.push('addProbe');
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(function () {
                    order.push('enable');
                })
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
        });

        it('creates the provider named "restify" and returns it', function () {
            var provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe with name first and type args', function () {
            var provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = [];
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                names.push(args[0]);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe', function () {
            var provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider once, after adding probes', function () {
            loadWithDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            assert.ok(fakeProvider.enable.calledOnce);
            assert.strictEqual(order[order.length - 1], 'enable');
            assert.strictEqual(
                order.filter(function (o) { return o === 'enable'; }).length,
                1
            );
            assert.ok(order.length > 1);
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = loadWithDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var provider = loadFallback();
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
            var provider = loadFallback();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () { p.fire(); });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var provider = loadFallback();
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId that increments from 1', function () {
            var provider = loadFallback();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider object on repeated require', function () {
            var first = loadWithDtraceProvider(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
