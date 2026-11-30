'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Loads a fresh copy of lib/dtrace.js. `behaviour` is either a mock
    // dtrace-provider module or an Error to throw when it is required.
    function loadFresh(behaviour) {
        clearCache();
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (behaviour instanceof Error) {
                    throw behaviour;
                }
                return behaviour;
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    afterEach(function () {
        Module._load = originalLoad;
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers a probe for each defined probe', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns increasing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var mockDtrace;
        var provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            mockDtrace = {
                createDTraceProvider: sinon.stub().returns(mockProvider)
            };
            provider = loadFresh(mockDtrace);
        });

        it('creates the provider named "restify"', function () {
            assert.ok(mockDtrace.createDTraceProvider.calledOnce);
            assert.ok(mockDtrace.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name first and stores the result',
            function () {
                var names = Object.keys(provider._rstfy_probes);
                assert.ok(names.length > 0);
                assert.strictEqual(mockProvider.addProbe.callCount,
                    names.length);

                mockProvider.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    assert.ok(names.indexOf(args[0]) !== -1);
                    assert.strictEqual(provider._rstfy_probes[args[0]].name,
                        args[0]);
                });
            });

        it('enables the provider exactly once', function () {
            assert.ok(mockProvider.enable.calledOnce);
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(mockDtrace.createDTraceProvider.calledOnce);
        });
    });
});
