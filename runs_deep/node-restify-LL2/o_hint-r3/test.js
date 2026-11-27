'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
        }
    }

    function makeMock() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, mod: mod };
    }

    afterEach(function () {
        if (Module._load !== originalLoad) {
            Module._load.restore && Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify and returns it', function () {
            var m = makeMock();
            var result = freshRequire(function () {
                return m.mod;
            });

            assert.ok(m.mod.createDTraceProvider.calledOnce);
            assert.strictEqual(m.mod.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe and records it in _rstfy_probes', function () {
            var m = makeMock();
            var result = freshRequire(function () {
                return m.mod;
            });

            var calls = m.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes), names);

            m.provider.addProbe.returnValues.forEach(function (probe, i) {
                assert.strictEqual(result._rstfy_probes[names[i]], probe);
            });
            calls.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeMock();
            freshRequire(function () {
                return m.mod;
            });
            assert.ok(m.provider.enable.calledOnce);
            assert.ok(m.provider.enable.calledAfter(
                m.provider.addProbe.lastCall ?
                    m.provider.addProbe : m.provider.enable));
        });

        it('adds nextId which yields increasing ids', function () {
            var m = makeMock();
            var result = freshRequire(function () {
                return m.mod;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = freshRequire(failing);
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

        it('fallback addProbe returns an object with fire', function () {
            var result = freshRequire(failing);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var result = freshRequire(failing);
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var result = freshRequire(failing);
            var a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });

        it('falls back if createDTraceProvider throws', function () {
            var result = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var m = makeMock();
            var first = freshRequire(function () {
                return m.mod;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(m.mod.createDTraceProvider.calledOnce);
            assert.ok(m.provider.enable.calledOnce);
        });
    });
});
