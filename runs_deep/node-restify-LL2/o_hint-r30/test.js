'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function loadWithDtraceProvider(behavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return behavior();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeMockDtrace() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy() };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probes };
    }

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (loadStub && loadStub.restore) {
            loadStub.restore();
        }
        loadStub = null;
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var m = makeMockDtrace();
            var result = loadWithDtraceProvider(function () {
                return m.dtrace;
            });
            assert.ok(m.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var m = makeMockDtrace();
            var result = loadWithDtraceProvider(function () {
                return m.dtrace;
            });
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.provider.addProbe.callCount, names.length);

            m.provider.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(result._rstfy_probes[name], m.probes[i]);
                // remaining args are probe argument type descriptors
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeMockDtrace();
            loadWithDtraceProvider(function () {
                return m.dtrace;
            });
            assert.ok(m.provider.enable.calledOnce);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                        ? m.provider.addProbe
                        : m.provider.addProbe
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            var m = makeMockDtrace();
            var result = loadWithDtraceProvider(function () {
                return m.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            var m = makeMockDtrace();
            var first = loadWithDtraceProvider(function () {
                return m.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(m.dtrace.createDTraceProvider.calledOnce);
            assert.ok(m.provider.enable.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var p = loadFallback();
            assert.ok(p);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof p[fn], 'function');
                }
            );
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            assert.strictEqual(p.removeProbe(), undefined);
            assert.strictEqual(p.disable(), undefined);
        });

        it('addProbe on the fallback returns an object with fire', function () {
            var p = loadFallback();
            var probe = p.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var p = loadFallback();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            var p = loadFallback();
            assert.strictEqual(typeof p.nextId, 'function');
            var a = p.nextId();
            assert.strictEqual(p.nextId(), a + 1);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var p = loadWithDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
            assert.ok(Object.keys(p._rstfy_probes).length > 0);
        });
    });
});
