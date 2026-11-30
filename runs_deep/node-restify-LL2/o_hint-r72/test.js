'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { mod: mod, provider: provider };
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
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with the no-op API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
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
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing ids starting from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var provider;

        beforeEach(function () {
            mock = makeMockDtrace();
            provider = freshRequire(function () {
                return mock.mod;
            });
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(mock.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                mock.mod.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, mock.provider);
        });

        it('adds each probe with its name first and stores the result', function () {
            var calls = mock.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, calls.length);
            calls.forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length > 1, 'probe has argument types');
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            assert.ok(
                mock.provider.enable.calledAfter(
                    mock.provider.addProbe.lastCall
                )
            );
        });

        it('attaches a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshRequire(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('does not re-add probes on repeated require', function () {
            var mock = makeMockDtrace();
            freshRequire(function () {
                return mock.mod;
            });
            var count = mock.provider.addProbe.callCount;
            require('../lib/dtrace.js');
            assert.strictEqual(mock.provider.addProbe.callCount, count);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });
    });
});
