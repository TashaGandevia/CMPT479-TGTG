'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    afterEach(function () {
        if (originalLoad) {
            Module._load = originalLoad;
            originalLoad = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.stub() };
                }),
                enable: sinon.stub(),
                fire: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = loadFresh();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var provider = loadFresh();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fakeProvider.addProbe.callCount
            );
            fakeProvider.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(provider._rstfy_probes.hasOwnProperty(name));
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    fakeProvider.addProbe.returnValues[i]
                );
            });
        });

        it('passes probe argument types after the probe name', function () {
            loadFresh();
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            loadFresh();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                        ? fakeProvider.addProbe
                        : fakeProvider.enable
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            var provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = loadFresh();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('populates _rstfy_probes with firing no-op probes', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh();
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('still provides nextId', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('uses the fallback provider', function () {
            mockDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = loadFresh();
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
