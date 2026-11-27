'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub && loadStub.restore && loadStub.wrappedMethod) {
            try { loadStub.restore(); } catch (e) { /* already restored */ }
        }
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var createStub;
        var provider;

        beforeEach(function () {
            mock = makeMockProvider();
            createStub = sinon.stub().returns(mock);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('registers every probe with its name as first argument', function () {
            assert.ok(mock.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, mock.addProbe.callCount);
            mock.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
            });
        });

        it('stores the probe objects returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.ok(mock.enable.calledOnce);
            assert.ok(mock.enable.calledAfter(mock.addProbe.lastCall));
        });

        it('adds a nextId function that returns increasing ids from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function');
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(provider.nextId(), first + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var mock = makeMockProvider();
            var first = freshRequire(function () {
                return { createDTraceProvider: sinon.stub().returns(mock) };
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(mock.enable.calledOnce);
        });
    });
});
