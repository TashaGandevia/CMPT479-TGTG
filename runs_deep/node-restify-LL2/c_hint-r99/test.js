'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceModule) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(
            function (request) {
                if (request === 'dtrace-provider') {
                    if (dtraceModule === 'throw') {
                        throw new Error('Cannot find module');
                    }
                    return dtraceModule;
                }
                return originalLoad.apply(Module, arguments);
            }
        );
        var result = require(DTRACE_PATH);
        loadStub.restore();
        loadStub = null;
        return result;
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
            var provider = loadFresh('throw');

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers all probes with fireable stubs', function () {
            var provider = loadFresh('throw');
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            assert.ok(names.indexOf('route-done') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh('throw');
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeMock() {
            var probes = [];
            var mockProvider = {
                addProbe: sinon.spy(function () {
                    var probe = { fire: sinon.spy() };
                    probes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            return {
                probes: probes,
                provider: mockProvider,
                module: {
                    createDTraceProvider: sinon.spy(function () {
                        return mockProvider;
                    })
                }
            };
        }

        it('creates a provider named restify', function () {
            var m = makeMock();
            var provider = loadFresh(m.module);

            assert.ok(m.module.createDTraceProvider.calledOnce);
            assert.strictEqual(
                m.module.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, m.provider);
        });

        it('adds probes with name first and stores them', function () {
            var m = makeMock();
            var provider = loadFresh(m.module);

            assert.ok(m.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                m.provider.addProbe.callCount);

            m.provider.addProbe.getCalls().forEach(function (call, i) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length > 1);
                assert.strictEqual(call.thisValue, m.provider);
                assert.strictEqual(
                    provider._rstfy_probes[name], m.probes[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeMock();
            loadFresh(m.module);

            assert.ok(m.provider.enable.calledOnce);
            assert.ok(m.provider.enable.calledAfter(
                m.provider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var m = makeMock();
            var provider = loadFresh(m.module);

            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh('throw');
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('shares nextId counter between requirers', function () {
            var first = loadFresh('throw');
            var id1 = first.nextId();
            var id2 = require(DTRACE_PATH).nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
