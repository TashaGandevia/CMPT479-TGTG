'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require('../lib/dtrace.js');
    } finally {
        Module._load = originalLoad;
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var mockProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds all probes with the probe name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            mockProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
            });
        });

        it('stores each probe in _rstfy_probes', function () {
            var names = mockProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('enables the provider once, after probes are added', function () {
            assert.ok(mockProvider.enable.calledOnce);
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe.lastCall ?
                    mockProvider.addProbe : mockProvider.enable));
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same cached provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('with dtrace-provider unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId that increments monotonically', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });
});
