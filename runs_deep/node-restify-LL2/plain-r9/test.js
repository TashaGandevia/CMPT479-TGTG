'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour(request);
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function throwing() {
        throw new Error('Cannot find module dtrace-provider');
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var mock = makeMockProvider();
            var create = sinon.stub().returns(mock);
            var result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock);
        });

        it('enables the provider exactly once', function () {
            var mock = makeMockProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            assert.strictEqual(mock.enable.callCount, 1);
        });

        it('registers probes with name as first argument and stores them',
        function () {
            var mock = makeMockProvider();
            var result = loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });

            assert.ok(mock.addProbe.callCount > 0);
            assert.ok(result._rstfy_probes);
            assert.strictEqual(Object.keys(result._rstfy_probes).length,
                mock.addProbe.callCount);

            mock.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(result._rstfy_probes[name],
                    call.returnValue);
                // PROVIDER used as `this`
                assert.strictEqual(call.thisValue, mock);
            });
        });

        it('calls enable after all probes are added', function () {
            var mock = makeMockProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            var lastAdd = mock.addProbe.lastCall;
            assert.ok(mock.enable.calledAfter(lastAdd));
        });

        it('adds nextId function to the provider', function () {
            var mock = makeMockProvider();
            var result = loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('with dtrace-provider unavailable (fallback)', function () {
        it('returns a no-op provider with expected methods', function () {
            var result = loadFresh(throwing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof result[m], 'function', m);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var result = loadFresh(throwing);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () { p.fire(); });
        });

        it('populates _rstfy_probes with firable probes', function () {
            var result = loadFresh(throwing);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('also falls back when createDTraceProvider throws', function () {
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

    describe('nextId', function () {
        it('returns sequential increasing ids starting at 1', function () {
            var result = loadFresh(throwing);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('shares counter state across calls on the same provider',
        function () {
            var result = loadFresh(throwing);
            var a = result.nextId();
            var b = result.nextId();
            assert.strictEqual(b, a + 1);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(throwing);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-register probes on repeated require', function () {
            var mock = makeMockProvider();
            loadFresh(function () {
                return { createDTraceProvider: function () { return mock; } };
            });
            var count = mock.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(mock.addProbe.callCount, count);
            assert.strictEqual(mock.enable.callCount, 1);
        });
    });
});
