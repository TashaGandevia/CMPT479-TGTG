'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMock() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy()
        };
        var lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named restify and returns it', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.lib;
            });
            assert.ok(m.lib.createDTraceProvider.calledOnce);
            assert.strictEqual(m.lib.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe and records it in _rstfy_probes', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.lib;
            });
            assert.ok(m.provider.addProbe.callCount > 0);
            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, m.provider.addProbe.callCount);
            m.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(call.thisValue, m.provider);
                assert.strictEqual(result._rstfy_probes[name],
                    call.returnValue);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var m = makeMock();
            loadFresh(function () {
                return m.lib;
            });
            assert.ok(m.provider.enable.calledOnce);
            assert.ok(m.provider.addProbe.lastCall
                .calledBefore(m.provider.enable.firstCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var m = makeMock();
            var result = loadFresh(function () {
                return m.lib;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return loadFresh(function () {
                throw new Error('Cannot find module');
            });
        }

        it('returns a stub provider with the expected methods', function () {
            var result = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof result[k], 'function', k);
            });
        });

        it('populates _rstfy_probes with stub probes', function () {
            var result = load();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var p = result._rstfy_probes[n];
                assert.strictEqual(typeof p.fire, 'function');
                assert.doesNotThrow(function () {
                    p.fire();
                });
            });
        });

        it('stub methods do not throw', function () {
            var result = load();
            assert.doesNotThrow(function () {
                result.enable();
                result.disable();
                result.fire();
                result.removeProbe();
            });
        });

        it('nextId returns sequential ids', function () {
            var result = load();
            var a = result.nextId();
            var b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var m = makeMock();
            var first = loadFresh(function () {
                return m.lib;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(m.lib.createDTraceProvider.calledOnce);
        });

        it('each fresh load has its own id counter', function () {
            var m1 = makeMock();
            var p1 = loadFresh(function () {
                return m1.lib;
            });
            p1.nextId();
            p1.nextId();
            var m2 = makeMock();
            var p2 = loadFresh(function () {
                return m2.lib;
            });
            assert.strictEqual(p2.nextId(), 1);
        });
    });
});
