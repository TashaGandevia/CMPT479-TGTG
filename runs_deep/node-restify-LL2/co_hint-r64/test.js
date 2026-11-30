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
        Module._load = origLoad;
        if (loadStub) {
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl(request);
            }
            return origLoad.apply(this, arguments);
        };
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, dtrace: dtrace };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var f = makeFakeProvider();
            mockDtraceProvider(function () {
                return f.dtrace;
            });

            var result = loadFresh();

            assert.strictEqual(result, f.provider);
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            var f = makeFakeProvider();
            mockDtraceProvider(function () {
                return f.dtrace;
            });

            var result = loadFresh();
            var keys = Object.keys(result._rstfy_probes);

            assert.ok(keys.length > 0);
            assert.strictEqual(f.provider.addProbe.callCount, keys.length);
            f.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(keys.indexOf(name) !== -1);
                assert.strictEqual(
                    result._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider after adding probes', function () {
            var f = makeFakeProvider();
            mockDtraceProvider(function () {
                return f.dtrace;
            });

            loadFresh();

            assert.ok(f.provider.enable.calledOnce);
            assert.ok(
                f.provider.enable.calledAfter(
                    f.provider.addProbe.lastCall
                        ? f.provider.addProbe
                        : f.provider.addProbe
                )
            );
        });

        it('adds a nextId function', function () {
            var f = makeFakeProvider();
            mockDtraceProvider(function () {
                return f.dtrace;
            });

            var result = loadFresh();
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var result = loadFresh();

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var result = loadFresh();
            var probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFresh();
            var keys = Object.keys(result._rstfy_probes);

            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('adds nextId which yields strictly increasing ids', function () {
            var result = loadFresh();
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();

            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('nextId starts at 1 for a freshly loaded module', function () {
            var result = loadFresh();
            assert.strictEqual(result.nextId(), 1);
        });

        it('returns the same provider on repeated require (cached)', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('fresh loads have independent id counters', function () {
            var first = loadFresh();
            first.nextId();
            first.nextId();
            var second = loadFresh();
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
