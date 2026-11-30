'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;
    var savedCache;

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
        });
    }

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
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

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeProvider();
            var create = sinon.stub().returns(fake);
            stubDtraceProvider(function () {
                return { createDTraceProvider: create };
            });

            var provider = loadFresh();

            assert.strictEqual(provider, fake);
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
        });

        it('registers every probe via addProbe and stores them', function () {
            var fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            var provider = loadFresh();

            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );

            fake.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.thisValue, fake);
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.ok(
                    Object.prototype.hasOwnProperty.call(
                        provider._rstfy_probes,
                        name
                    )
                );
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            loadFresh();

            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall.returnValue ?
                        fake.addProbe : fake.addProbe
                )
            );
        });

        it('adds a nextId function to the provider', function () {
            var fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            return loadFresh();
        }

        it('falls back to a no-op provider', function () {
            var provider = loadFallback();

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            var provider = loadFallback();
            var probe = provider.addProbe('x');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var provider = loadFallback();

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

        it('nextId returns sequential increasing ids starting at 1',
            function () {
                var provider = loadFallback();

                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
                assert.strictEqual(provider.nextId(), 3);
            });

        it('each fresh load has its own id counter', function () {
            var p1 = loadFallback();
            p1.nextId();
            p1.nextId();
            loadStub.restore();
            loadStub = null;

            var p2 = loadFallback();
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
        });
    });
});
