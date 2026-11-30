var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load', function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    describe('with dtrace-provider available', function () {
        var provider;
        var fakeModule;
        var result;

        beforeEach(function () {
            provider = makeFakeProvider();
            fakeModule = {
                createDTraceProvider: sinon.spy(function () {
                    return provider;
                })
            };
            stubDtraceProvider(function () {
                return fakeModule;
            });
            result = loadFresh();
        });

        it('creates the provider named restify and returns it', function () {
            assert.strictEqual(fakeModule.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fakeModule.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, provider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(provider.addProbe.callCount > 0);
            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(provider.addProbe.callCount, names.length);
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(result._rstfy_probes.hasOwnProperty(args[0]));
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
                assert.strictEqual(typeof result._rstfy_probes[name].fire,
                    'function');
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall));
        });

        it('adds a nextId function that returns increasing ints', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, result);
            assert.strictEqual(fakeModule.createDTraceProvider.callCount, 1);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            result = loadFresh();
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (fn) {
                    assert.strictEqual(typeof result[fn], 'function');
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('registers probes with fire functions', function () {
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof result._rstfy_probes[name].fire,
                    'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[name].fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('provides nextId', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var result = loadFresh();
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
