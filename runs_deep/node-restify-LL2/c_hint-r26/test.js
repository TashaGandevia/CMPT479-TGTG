'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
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

    function makeFakeDtrace() {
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
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers all probes, enables the provider', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (n) {
                    assert.ok(names.indexOf(n) !== -1, 'missing probe ' + n);
                });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('passes probe argument types after the name', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            fake.provider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('adds a nextId function that increments from 1', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var result = loadFallback();
                var p = result.addProbe('x');
                assert.strictEqual(typeof p.fire, 'function');
                assert.strictEqual(p.fire(), undefined);
            });

        it('populates _rstfy_probes with probes having fire', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.indexOf('route-start') !== -1);
            assert.ok(keys.indexOf('route-done') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var result = loadFresh(function () {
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

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('shares the id counter across requires', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            var a = first.nextId();
            var b = require(DTRACE_PATH).nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
