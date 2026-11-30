'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;
    var savedCache;

    function freshLoad(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderImpl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), name: arguments[0] };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        originalLoad = Module._load;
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
        var provider;
        var createStub;
        var result;

        beforeEach(function () {
            provider = makeMockProvider();
            createStub = sinon.stub().returns(provider);
            result = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and exports it', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers every probe with its name as first argument', function () {
            assert.ok(provider.addProbe.callCount > 0);
            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, provider.addProbe.callCount);
            provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                assert.ok(names.indexOf(call.args[0]) !== -1);
                var probe = result._rstfy_probes[call.args[0]];
                assert.strictEqual(probe, call.returnValue);
            });
        });

        it('calls addProbe with the provider as context', function () {
            provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(call.thisValue, provider);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall.returnValue
                        ? provider.addProbe
                        : provider.addProbe
                )
            );
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same object when required again (singleton)', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(createStub.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.disable();
                result.removeProbe();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probe objects', function () {
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('provides a working nextId', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });

        it('returns the same object on subsequent require', function () {
            assert.strictEqual(require(DTRACE_PATH), result);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('starts at 1 on a fresh module and increments by 1', function () {
            var result = freshLoad(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });
});
