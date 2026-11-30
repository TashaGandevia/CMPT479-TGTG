'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    function loadFresh(dtraceStub) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceStub === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return dtraceStub;
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadFresh(null);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('registers probes with fire functions', function () {
            var provider = loadFresh(null);
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = loadFresh(null);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeStub() {
            var provider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            var stub = {
                createDTraceProvider: sinon.spy(function () {
                    return provider;
                })
            };
            return { stub: stub, provider: provider };
        }

        it('creates provider named restify and returns it', function () {
            var m = makeStub();
            var result = loadFresh(m.stub);
            assert.ok(m.stub.createDTraceProvider.calledOnce);
            assert.strictEqual(m.stub.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var m = makeStub();
            var result = loadFresh(m.stub);
            assert.ok(m.provider.addProbe.callCount > 0);
            var names = m.provider.addProbe.getCalls().map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.strictEqual(c.thisValue, m.provider);
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
            assert.ok(names.indexOf('route-start') !== -1);
        });

        it('enables the provider once after adding probes', function () {
            var m = makeStub();
            loadFresh(m.stub);
            assert.ok(m.provider.enable.calledOnce);
            assert.ok(m.provider.enable.calledAfter(
                m.provider.addProbe.lastCall ?
                    m.provider.addProbe : m.provider.enable));
        });

        it('adds nextId to the provider', function () {
            var m = makeStub();
            var result = loadFresh(m.stub);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh(null);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });
    });
});
