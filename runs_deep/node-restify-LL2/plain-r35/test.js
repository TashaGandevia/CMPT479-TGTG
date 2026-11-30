'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var savedCache;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour(request);
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeFakeProvider() {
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

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('with a working dtrace-provider', function () {
        var provider;
        var createSpy;
        var result;

        beforeEach(function () {
            provider = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return provider;
            });
            result = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('exports the created provider', function () {
            assert.strictEqual(result, provider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(provider.addProbe.callCount > 0);
            var names = provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            provider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1, 'probe has argument types');
            });
            assert.ok(names.indexOf('route-start') !== -1);
        });

        it('stores returned probes in _rstfy_probes', function () {
            provider.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(
                    result._rstfy_probes[a[0]],
                    provider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider once', function () {
            assert.strictEqual(provider.enable.callCount, 1);
        });

        it('enables after adding all probes', function () {
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider when required again', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (k) {
                    assert.strictEqual(typeof result[k], 'function', k);
                }
            );
        });

        it('fallback methods do not throw', function () {
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback probes have a fire function', function () {
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    result._rstfy_probes[k].fire();
                });
            });
        });

        it('fallback addProbe returns a probe with fire', function () {
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('adds nextId to the fallback provider', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
            assert.strictEqual(result.nextId(), 1);
        });
    });

    describe('probe definitions', function () {
        it('are consumed once per fresh load with same args', function () {
            var p1 = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return p1;
                    }
                };
            });
            var p2 = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return p2;
                    }
                };
            });
            assert.deepStrictEqual(p2.addProbe.args, p1.addProbe.args);
        });
    });
});
