'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl(request);
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { fakeProbeFor: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (loadStub && loadStub.restore) {
            loadStub.restore();
        }
    });

    describe('with a working dtrace-provider', function () {
        var fakeProvider;
        var createSpy;
        var result;

        beforeEach(function () {
            fakeProvider = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            result = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates the provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('returns the provider created by dtrace-provider', function () {
            assert.strictEqual(result, fakeProvider);
        });

        it('adds probes, each called with its name first', function () {
            var probeNames = Object.keys(result._rstfy_probes);
            assert.ok(probeNames.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount,
                probeNames.length);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(probeNames.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probes returned by addProbe by name', function () {
            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].fakeProbeFor,
                    name);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('enables after probes are added', function () {
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall ?
                    fakeProvider.addProbe.lastCall : fakeProvider.addProbe));
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId on the fallback', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('shares the id counter across requires', function () {
            var first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            var id1 = first.nextId();
            var id2 = require(DTRACE_PATH).nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
