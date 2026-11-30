'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWithProvider(createImpl) {
        clearCache();
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return createImpl();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = originalLoad;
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

    beforeEach(clearCache);

    afterEach(function () {
        Module._load = originalLoad;
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        it('creates provider named restify and returns it', function () {
            var fake = makeFakeProvider();
            var create = sinon.spy(function () {
                return fake;
            });
            var result = loadWithProvider(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe and enables the provider once', function () {
            var fake = makeFakeProvider();
            var result = loadWithProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(fake.enable.calledOnce);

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

        it('enables after all probes were added', function () {
            var fake = makeFakeProvider();
            loadWithProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                )
            );
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a stub provider with no-op methods', function () {
            var result = loadFallback();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('stub addProbe returns a probe with fire function', function () {
            var result = loadFallback();
            var probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with probe objects', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });
        });
    });

    describe('nextId', function () {
        it('returns incrementing ids starting at 1', function () {
            var result = loadWithProvider(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('is attached to the provider from dtrace-provider', function () {
            var fake = makeFakeProvider();
            var result = loadWithProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(result, fake);
            assert.strictEqual(fake.nextId(), 1);
            assert.strictEqual(fake.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns same provider on repeated require', function () {
            var first = loadWithProvider(function () {
                throw new Error('no dtrace');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('creates a fresh provider after cache is cleared', function () {
            var first = loadWithProvider(function () {
                throw new Error('no dtrace');
            });
            first.nextId();
            var second = loadWithProvider(function () {
                throw new Error('no dtrace');
            });
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
