'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadDtrace(dtraceProviderImpl) {
    // dtraceProviderImpl: object to return, or null to make require throw
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (dtraceProviderImpl === null) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return dtraceProviderImpl;
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadDtrace(null);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
                provider.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            var provider = loadDtrace(null);
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            assert.ok(names.indexOf('route-done') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing integers', function () {
            var provider = loadDtrace(null);
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeMock() {
            var probes = [];
            var provider = {
                addProbe: sinon.spy(function () {
                    var probe = { fire: sinon.spy(), name: arguments[0] };
                    probes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            return {
                provider: provider,
                probes: probes,
                module: {
                    createDTraceProvider: sinon.spy(function () {
                        return provider;
                    })
                }
            };
        }

        it('creates a provider named restify', function () {
            var m = makeMock();
            var result = loadDtrace(m.module);
            assert.ok(m.module.createDTraceProvider.calledOnce);
            assert.strictEqual(m.module.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe with its name first and enables once', function () {
            var m = makeMock();
            var result = loadDtrace(m.module);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.provider.addProbe.callCount, names.length);
            m.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                // remaining args are probe argument types
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
            assert.ok(m.provider.enable.calledOnce);
        });

        it('enable is called after probes are added', function () {
            var m = makeMock();
            loadDtrace(m.module);
            assert.ok(m.provider.enable.calledAfter(
                m.provider.addProbe.lastCall));
        });

        it('adds nextId to the provider', function () {
            var m = makeMock();
            var result = loadDtrace(m.module);
            assert.strictEqual(typeof result.nextId, 'function');
            var first = result.nextId();
            assert.strictEqual(result.nextId(), first + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadDtrace(null);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });

        it('each fresh load has independent id counters', function () {
            var a = loadDtrace(null);
            a.nextId();
            a.nextId();
            var b = loadDtrace(null);
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
