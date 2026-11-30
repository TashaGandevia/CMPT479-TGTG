'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var savedCacheEntry;

    function loadFresh(fakeLoader) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return fakeLoader();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('registers the standard restify probes', function () {
            ['route-start', 'route-done', 'handler-start',
                'handler-done'].forEach(function (n) {
                assert.ok(provider._rstfy_probes[n], 'missing probe ' + n);
            });
        });

        it('adds a nextId function returning increasing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var fakeDtrace;
        var provider;

        beforeEach(function () {
            var probeObjs = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                fire: sinon.spy()
            };
            fakeProvider.probeObjs = probeObjs;
            fakeDtrace = {
                createDTraceProvider: sinon.spy(function () {
                    return fakeProvider;
                })
            };
            provider = loadFresh(function () {
                return fakeDtrace;
            });
        });

        it('creates a provider named "restify"', function () {
            assert.ok(fakeDtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fakeDtrace.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name first, then arg types', function () {
            var calls = fakeProvider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.strictEqual(calls.length,
                Object.keys(provider._rstfy_probes).length);
        });

        it('stores the probes returned by addProbe by name', function () {
            fakeProvider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(provider._rstfy_probes[args[0]],
                    fakeProvider.probeObjs[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall ?
                    fakeProvider.addProbe : fakeProvider.enable));
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('does not re-create the provider on subsequent requires',
            function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(fakeDtrace.createDTraceProvider.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
