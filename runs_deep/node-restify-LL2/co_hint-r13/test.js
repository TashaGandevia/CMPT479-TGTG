'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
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
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        var fake = {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return fake;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and enables it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake;
            });

            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake;
            });

            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (c, i) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.strictEqual(c.thisValue, fake.provider);
                assert.strictEqual(
                    result._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables after all probes were added', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake;
            });
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that increments from 1', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same cached provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (name) {
                    assert.strictEqual(typeof result[name], 'function');
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            var result = loadFallback();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {
                        return [];
                    });
                });
            });
        });

        it('provides nextId that increments from 1', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('exposes the same probe names as the dtrace-provider path',
        function () {
            var fake = makeFakeDtrace();
            var withProvider = loadFresh(function () {
                return fake;
            });
            var namesA = Object.keys(withProvider._rstfy_probes).sort();
            var fallback = loadFallback();
            var namesB = Object.keys(fallback._rstfy_probes).sort();
            assert.deepStrictEqual(namesB, namesA);
        });
    });
});
