'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad;
    var dtraceBehavior;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider' && dtraceBehavior) {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('returns a fallback provider with no-op methods', function () {
            var provider = loadFresh();

            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var provider = loadFresh();
                var probe = provider.addProbe('x');

                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });

        it('registers probes in _rstfy_probes', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds nextId that increments', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createStub;

        beforeEach(function () {
            mockProvider = {
                enable: sinon.spy(),
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                removeProbe: sinon.spy(),
                disable: sinon.spy(),
                fire: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            dtraceBehavior = function () {
                return { createDTraceProvider: createStub };
            };
        });

        it('creates a provider named restify', function () {
            var provider = loadFresh();

            assert.strictEqual(provider, mockProvider);
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
        });

        it('adds each probe with its name as first argument', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            assert.strictEqual(mockProvider.addProbe.callCount, names.length);
            mockProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                assert.strictEqual(call.thisValue, mockProvider);
            });
        });

        it('stores returned probes by name', function () {
            var provider = loadFresh();

            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once after adding probes', function () {
            loadFresh();

            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe));
        });

        it('attaches nextId to the provider', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            dtraceBehavior = function () {
                throw new Error('nope');
            };
            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
        });
    });
});
