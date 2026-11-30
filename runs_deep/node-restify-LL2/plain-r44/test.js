'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        var result;
        try {
            result = require(DTRACE_PATH);
        } finally {
            loadStub.restore();
        }
        return result;
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (Module._load !== origLoad) {
            Module._load = origLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var createSpy;
        var result;

        beforeEach(function () {
            provider = makeMockProvider();
            createSpy = sinon.spy(function () {
                return provider;
            });
            result = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('returns the provider created by dtrace-provider', function () {
            assert.strictEqual(result, provider);
        });

        it('adds each probe and records it in _rstfy_probes', function () {
            assert.ok(provider.addProbe.callCount > 0);
            var names = provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (name, i) {
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(
                    result._rstfy_probes[name],
                    provider.addProbe.returnValues[i]
                );
            });
        });

        it('includes the route-start probe', function () {
            assert.ok(result._rstfy_probes['route-start']);
        });

        it('calls enable exactly once, after probes were added', function () {
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                        ? provider.addProbe
                        : provider.enable
                )
            );
        });

        it('adds nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                }
            );
        });

        it('fallback methods are safe no-ops', function () {
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides nextId that increments from 1', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });

        it('does not re-add probes on repeated require', function () {
            var provider = makeMockProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });
            var count = provider.addProbe.callCount;
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(provider.addProbe.callCount, count);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });
});
