'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

/**
 * Loads a fresh copy of lib/dtrace.js, with `require('dtrace-provider')`
 * replaced by the given behaviour.
 */
function loadFresh(dtraceProviderImpl) {
    clearCache();
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderImpl();
        }
        return origLoad.apply(Module, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeProvider() {
    var provider = {
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy() };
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

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('adds nextId which returns increasing integers', function () {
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
        var fake;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            provider = loadFresh(function () {
                return fake.lib;
            });
        });

        it('creates a provider named "restify"', function () {
            assert.ok(fake.lib.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe and stores it in _rstfy_probes', function () {
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            var names = calls.map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            calls.forEach(function (c, i) {
                assert.strictEqual(
                    provider._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('passes probe argument types after the name', function () {
            fake.provider.addProbe.getCalls().forEach(function (c) {
                assert.ok(c.args.length > 1);
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.ok(fake.provider.enable.calledOnce);
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds nextId that increments sequentially', function () {
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
            assert.strictEqual(provider.nextId(), first + 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            clearCache();
            var origLoad = Module._load;
            var stub = sinon.stub(Module, '_load').callsFake(function (req) {
                if (req === 'dtrace-provider') {
                    return fake.lib;
                }
                return origLoad.apply(Module, arguments);
            });
            var a, b;
            try {
                a = require(DTRACE_PATH);
                b = require(DTRACE_PATH);
            } finally {
                stub.restore();
            }
            assert.strictEqual(a, b);
            assert.ok(fake.lib.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });
    });
});
