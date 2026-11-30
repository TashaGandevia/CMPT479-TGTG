'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadWithDtraceProvider(behavior) {
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return behavior();
        }
        return origLoad.apply(this, arguments);
    });
    delete require.cache[DTRACE_PATH];
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.ok(provider);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('nextId returns incrementing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var provider;
        var dtraceModule;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            dtraceModule = { createDTraceProvider: createStub };
            provider = loadWithDtraceProvider(function () {
                return dtraceModule;
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWithExactly('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            var calls = fakeProvider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                return args[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes), names);
        });

        it('stores the probe returned by addProbe', function () {
            var names = Object.keys(provider._rstfy_probes);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n],
                    fakeProvider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe));
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadWithDtraceProvider(function () {
                throw new Error('nope');
            });
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });
    });
});
