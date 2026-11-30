'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(mockDtrace) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (mockDtrace === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return mockDtrace;
            }
            return originalLoad.apply(this, arguments);
        });
        var result;
        try {
            result = require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
        return result;
    }

    function makeMock() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var m = makeMock();
            var result = loadFresh(m.dtrace);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers each probe and stores it in _rstfy_probes', function () {
            var m = makeMock();
            var result = loadFresh(m.dtrace);
            var calls = m.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (c) {
                var name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(result._rstfy_probes[name], c.returnValue);
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeMock();
            loadFresh(m.dtrace);
            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            var m = makeMock();
            var result = loadFresh(m.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('without dtrace-provider', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (k) {
                    assert.strictEqual(typeof result[k], 'function', k);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadFresh(null);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFresh(null);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });
    });

    describe('nextId', function () {
        it('starts at 1 and increments monotonically', function () {
            var result = loadFresh(null);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('restarts from 1 on a fresh module load', function () {
            var a = loadFresh(null);
            a.nextId();
            a.nextId();
            var b = loadFresh(null);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(null);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
