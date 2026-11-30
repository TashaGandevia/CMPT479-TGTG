'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshLoad(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the stub API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createStub;
        var provider;
        var probeObjects;

        beforeEach(function () {
            probeObjects = [];
            mockProvider = {
                addProbe: sinon.spy(function () {
                    var probe = { fire: sinon.spy() };
                    probeObjects.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            mockProvider.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    probeObjects[i]
                );
                assert.ok(call.args.length > 1);
            });
        });

        it('stores one entry in _rstfy_probes per addProbe call', function () {
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                mockProvider.addProbe.callCount
            );
        });

        it('calls enable exactly once, after probes are added', function () {
            assert.strictEqual(mockProvider.enable.callCount, 1);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                )
            );
        });

        it('adds nextId which increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(mockProvider.enable.callCount, 1);
        });
    });
});
