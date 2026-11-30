'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWith(fakeDtrace) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeDtrace instanceof Error) {
                    throw fakeDtrace;
                }
                return fakeDtrace;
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

    function makeFake() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFake();
            var result = loadWith(fake);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            var fake = makeFake();
            var result = loadWith(fake);
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            var names = calls.map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes), names);
            calls.forEach(function (c) {
                var name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(result._rstfy_probes[name].name, name);
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFake();
            loadWith(fake);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('enables after all probes are added', function () {
            var fake = makeFake();
            loadWith(fake);
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var result = loadWith(new Error('not found'));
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

        it('fallback addProbe returns an object with fire', function () {
            var result = loadWith(new Error('not found'));
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var result = loadWith(new Error('not found'));
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var result = loadWith(makeFake());
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns increasing positive integers', function () {
            var result = loadWith(new Error('nope'));
            var prev = 0;
            for (var i = 0; i < 100; i++) {
                var id = result.nextId();
                assert.ok(Number.isInteger(id));
                assert.strictEqual(id, prev + 1);
                prev = id;
            }
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadWith(makeFake());
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-add probes on repeated require', function () {
            var fake = makeFake();
            loadWith(fake);
            var count = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.ok(fake.provider.enable.calledOnce);
        });
    });
});
