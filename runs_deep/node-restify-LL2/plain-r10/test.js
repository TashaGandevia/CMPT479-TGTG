'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalCache;

    function loadWith(dtraceBehavior) {
        var originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    beforeEach(function () {
        originalCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (originalCache) {
            require.cache[DTRACE_PATH] = originalCache;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createSpy;

        beforeEach(function () {
            mock = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return mock;
            });
            provider = loadWith(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('registers each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mock.addProbe.callCount, names.length);
            mock.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probe returned by addProbe by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(
                mock.enable.calledAfter(
                    mock.addProbe.lastCall
                        ? mock.addProbe
                        : mock.addProbe
                )
            );
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
