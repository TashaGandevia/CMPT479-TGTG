'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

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

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    describe('with dtrace-provider available', function () {
        var provider;
        var createSpy;
        var result;

        beforeEach(function () {
            provider = makeMockProvider();
            createSpy = sinon.spy(function () {
                return provider;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            result = loadFresh();
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('returns the created provider', function () {
            assert.strictEqual(result, provider);
        });

        it('adds probes, each with a string name first', function () {
            assert.ok(provider.addProbe.callCount > 0);
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
            });
        });

        it('stores every probe in _rstfy_probes by name', function () {
            assert.strictEqual(typeof result._rstfy_probes, 'object');
            var names = provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n],
                    provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall ?
                    provider.addProbe.lastCall : provider.addProbe));
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, result);
            assert.strictEqual(createSpy.callCount, 1);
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
            assert.strictEqual(typeof result, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers fallback probes with fire functions', function () {
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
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
            assert.strictEqual(typeof result._rstfy_probes, 'object');
        });
    });
});
