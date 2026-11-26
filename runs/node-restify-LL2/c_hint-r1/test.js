'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    // Load a fresh copy of lib/dtrace.js with 'dtrace-provider' mocked.
    function loadWith(dtraceModuleFactory) {
        clearCache();
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceModuleFactory();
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
        originalLoad = Module._load;
        clearCache();
    });

    afterEach(function () {
        Module._load = originalLoad;
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify"', function () {
            var fake = makeFakeProvider();
            var createStub = sinon.stub().returns(fake);
            var result = loadWith(function () {
                return { createDTraceProvider: createStub };
            });

            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe with its name as first argument', function () {
            var fake = makeFakeProvider();
            var result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );

            names.forEach(function (name, i) {
                assert.strictEqual(
                    result._rstfy_probes[name],
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('calls addProbe with the provider as `this`', function () {
            var fake = makeFakeProvider();
            loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            fake.addProbe.thisValues.forEach(function (t) {
                assert.strictEqual(t, fake);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeProvider();
            loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('attaches a nextId function', function () {
            var fake = makeFakeProvider();
            var result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var result = loadFallback();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('also treats a throwing createDTraceProvider as failure',
            function () {
                var result = loadWith(function () {
                    return {
                        createDTraceProvider: function () {
                            throw new Error('boom');
                        }
                    };
                });
                assert.strictEqual(typeof result.addProbe, 'function');
                assert.strictEqual(typeof result.nextId, 'function');
                assert.ok(Object.keys(result._rstfy_probes).length > 0);
            });
    });

    describe('nextId', function () {
        it('returns sequential increasing integers starting at 1', function () {
            var result = loadWith(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps independent counters per fresh module load', function () {
            var a = loadWith(function () {
                throw new Error('no dtrace');
            });
            a.nextId();
            a.nextId();
            var b = loadWith(function () {
                throw new Error('no dtrace');
            });
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadWith(function () {
                throw new Error('no dtrace');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-add probes or re-enable on repeated require',
            function () {
                var fake = makeFakeProvider();
                loadWith(function () {
                    return {
                        createDTraceProvider: function () {
                            return fake;
                        }
                    };
                });
                var addCount = fake.addProbe.callCount;
                require(DTRACE_PATH);
                require(DTRACE_PATH);
                assert.strictEqual(fake.addProbe.callCount, addCount);
                assert.strictEqual(fake.enable.callCount, 1);
            });
    });
});
