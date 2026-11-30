'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad;
    var origCacheEntry;

    beforeEach(function () {
        origLoad = Module._load;
        origCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        if (origCacheEntry) {
            require.cache[DTRACE_PATH] = origCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function loadWithoutDtraceProvider() {
        return loadWithDtraceProvider(function () {
            throw new Error('Cannot find module dtrace-provider');
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadWithoutDtraceProvider();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(typeof provider.addProbe().fire, 'function');
        });

        it('registers probes with fire functions', function () {
            var provider = loadWithoutDtraceProvider();

            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function that increments', function () {
            var provider = loadWithoutDtraceProvider();

            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated requires', function () {
            var provider = loadWithoutDtraceProvider();
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider, adds probes and enables it',
            function () {
                var probeObjs = [];
                var fakeProvider = {
                    addProbe: sinon.spy(function () {
                        var p = { fire: sinon.spy() };
                        probeObjs.push(p);
                        return p;
                    }),
                    enable: sinon.spy()
                };
                var create = sinon.spy(function () {
                    return fakeProvider;
                });

                var provider = loadWithDtraceProvider(function () {
                    return { createDTraceProvider: create };
                });

                assert.strictEqual(provider, fakeProvider);
                assert.ok(create.calledOnce);
                assert.strictEqual(create.firstCall.args[0], 'restify');

                assert.ok(fakeProvider.addProbe.callCount > 0);
                assert.strictEqual(fakeProvider.enable.callCount, 1);

                // enable is called after all probes are added
                assert.ok(
                    fakeProvider.enable.calledAfter(
                        fakeProvider.addProbe.lastCall
                    )
                );

                // each probe is stored by name (first arg to addProbe)
                var names = fakeProvider.addProbe.args.map(function (a) {
                    assert.strictEqual(typeof a[0], 'string');
                    return a[0];
                });
                assert.deepStrictEqual(
                    Object.keys(provider._rstfy_probes).sort(),
                    names.slice().sort()
                );
                names.forEach(function (n, i) {
                    assert.strictEqual(provider._rstfy_probes[n], probeObjs[i]);
                });

                // addProbe was invoked with this === provider
                assert.ok(fakeProvider.addProbe.alwaysCalledOn(fakeProvider));
            });

        it('adds nextId to the provider', function () {
            var fakeProvider = {
                addProbe: function () {
                    return { fire: function () {} };
                },
                enable: function () {}
            };
            var provider = loadWithDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fakeProvider;
                    }
                };
            });

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var provider = loadWithDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
