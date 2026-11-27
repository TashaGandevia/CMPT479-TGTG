'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(Module, arguments);
        });
        var mod;
        try {
            mod = require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
        return mod;
    }

    function failingDtrace() {
        throw new Error('dtrace-provider not available');
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var fake = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { fake: fake, provider: provider };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadFresh(failingDtrace);
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var provider = loadFresh(failingDtrace);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers every probe in _rstfy_probes', function () {
            var provider = loadFresh(failingDtrace);
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var d = makeFakeDtrace();
            var provider = loadFresh(function () {
                return d.fake;
            });
            assert.strictEqual(provider, d.provider);
            assert.strictEqual(d.fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                d.fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('adds each probe with its name first and arg types after', function () {
            var d = makeFakeDtrace();
            var provider = loadFresh(function () {
                return d.fake;
            });
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(d.provider.addProbe.callCount, names.length);

            d.provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                assert.strictEqual(call.thisValue, d.provider);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            var d = makeFakeDtrace();
            var provider = loadFresh(function () {
                return d.fake;
            });
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            var d = makeFakeDtrace();
            loadFresh(function () {
                return d.fake;
            });
            assert.strictEqual(d.provider.enable.callCount, 1);
            assert.ok(d.provider.enable.calledAfter(d.provider.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting from 1', function () {
            var provider = loadFresh(failingDtrace);
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            var first = loadFresh(failingDtrace);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-add probes on subsequent requires', function () {
            var d = makeFakeDtrace();
            loadFresh(function () {
                return d.fake;
            });
            var count = d.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(d.provider.addProbe.callCount, count);
            assert.strictEqual(d.provider.enable.callCount, 1);
        });
    });
});
