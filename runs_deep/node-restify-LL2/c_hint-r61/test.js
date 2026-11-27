'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderImpl();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeProvider();
            var createStub = sinon.stub().returns(fake);
            var result = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });

            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe with its name as first argument', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            // the probe stored is what addProbe returned
            fake.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(
                    result._rstfy_probes[a[0]],
                    fake.addProbe.returnValues[i]
                );
            });
            // each addProbe call has argument type strings after the name
            fake.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            var fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function that returns increasing ids', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider object', function () {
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

        it('fallback addProbe returns an object with a fire function', function () {
            var result = loadFallback();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
            });
        });

        it('provides nextId starting at 1 and incrementing', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            var first = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('nextId ids are shared across requires', function () {
            var fake = makeFakeProvider();
            var first = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            var id1 = first.nextId();
            var id2 = require(DTRACE_PATH).nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
