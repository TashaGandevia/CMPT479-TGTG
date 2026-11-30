'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWith(behaviour) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behaviour(request);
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

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        var mock = {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return mock;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            assert.strictEqual(mock.createDTraceProvider.callCount, 1);
            assert.strictEqual(mock.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, mock.provider);
        });

        it('adds every probe with its name as the first argument', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mock.provider.addProbe.callCount, names.length);

            mock.provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var mock = makeMockDtrace();
                loadWith(function () {
                    return mock;
                });

                assert.strictEqual(mock.provider.enable.callCount, 1);
                assert.ok(mock.provider.enable.calledAfter(
                    mock.provider.addProbe.lastCall));
            });

        it('adds a nextId function that increments from 1', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('does not throw and returns a stub provider', function () {
            var result;
            assert.doesNotThrow(function () {
                result = loadFallback();
            });
            assert.ok(result);
            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
        });

        it('stub addProbe returns an object with a fire function',
            function () {
                var result = loadFallback();
                var probe = result.addProbe('x', 'char *');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });

        it('populates _rstfy_probes with stub probes', function () {
            var result = loadFallback();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId that increments from 1', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var mock = makeMockDtrace();
            var first = loadWith(function () {
                return mock;
            });
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(mock.createDTraceProvider.callCount, 1);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });

        it('shares nextId state across requires', function () {
            var mock = makeMockDtrace();
            var first = loadWith(function () {
                return mock;
            });
            assert.strictEqual(first.nextId(), 1);
            var second = require(DTRACE_PATH);
            assert.strictEqual(second.nextId(), 2);
        });
    });

    describe('with the real environment', function () {
        it('exports a usable provider', function () {
            clearCache();
            var result = require(DTRACE_PATH);
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(typeof result._rstfy_probes, 'object');
            assert.strictEqual(typeof result.enable, 'function');
        });
    });
});
