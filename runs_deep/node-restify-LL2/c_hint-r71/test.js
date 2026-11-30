'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWith(behaviour) {
        // behaviour: function(request) -> module or throws, only for dtrace-provider
        clearCache();
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = originalLoad;
            originalLoad = null;
        }
    }

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    afterEach(function () {
        if (originalLoad) {
            Module._load = originalLoad;
            originalLoad = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var m = makeMockDtrace();
            var result = loadWith(function () {
                return m.dtrace;
            });

            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe, stores them and enables the provider', function () {
            var m = makeMockDtrace();
            var result = loadWith(function () {
                return m.dtrace;
            });

            assert.ok(m.provider.addProbe.callCount > 0);
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.strictEqual(typeof result._rstfy_probes, 'object');

            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, m.provider.addProbe.callCount);

            m.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(result._rstfy_probes[name].name, name);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(call.thisValue, m.provider);
            });
        });

        it('enables after all probes are added', function () {
            var m = makeMockDtrace();
            loadWith(function () {
                return m.dtrace;
            });
            assert.ok(m.provider.enable.calledAfter(m.provider.addProbe.lastCall));
        });

        it('adds a nextId function returning incrementing ids from 1', function () {
            var m = makeMockDtrace();
            var result = loadWith(function () {
                return m.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (k) {
                    assert.strictEqual(typeof result[k], 'function', k);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            var result = load();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var result = load();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('provides nextId producing sequential ids starting at 1', function () {
            var result = load();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var m = makeMockDtrace();
            var first = loadWith(function () {
                return m.dtrace;
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });

        it('shares id counter between users of the same provider', function () {
            var m = makeMockDtrace();
            var first = loadWith(function () {
                return m.dtrace;
            });
            var second = require('../lib/dtrace.js');
            var a = first.nextId();
            var b = second.nextId();
            assert.strictEqual(b, a + 1);
        });

        it('a fresh load resets the id counter', function () {
            var m1 = makeMockDtrace();
            var r1 = loadWith(function () {
                return m1.dtrace;
            });
            r1.nextId();
            r1.nextId();
            var m2 = makeMockDtrace();
            var r2 = loadWith(function () {
                return m2.dtrace;
            });
            assert.notStrictEqual(r1, r2);
            assert.strictEqual(r2.nextId(), 1);
        });
    });
});
