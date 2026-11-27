'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

/**
 * Load a fresh copy of lib/dtrace.js. `providerLoader` is called whenever the
 * module requires 'dtrace-provider' and may return a fake or throw.
 */
function loadFresh(providerLoader) {
    var originalLoad = Module._load;
    var saved = require.cache[DTRACE_PATH];
    delete require.cache[DTRACE_PATH];

    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return providerLoader();
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
        if (saved) {
            require.cache[DTRACE_PATH] = saved;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    }
}

function makeFakeProvider() {
    var provider = {
        addProbe: sinon.spy(function (name) {
            return { name: name, fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        fire: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op provider with the expected API', function () {
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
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
                // should be callable without throwing
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('addProbe on the fallback returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns increasing integers', function () {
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
                return fake.dtrace;
            });
        });

        it('creates a provider named "restify" and exports it', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name first and stores the result', function () {
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.thisValue, fake.provider);
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            var originalLoad = Module._load;
            var saved = require.cache[DTRACE_PATH];
            delete require.cache[DTRACE_PATH];
            Module._load = function (request) {
                if (request === 'dtrace-provider') {
                    return fake.dtrace;
                }
                return originalLoad.apply(this, arguments);
            };
            try {
                var a = require(DTRACE_PATH);
                var b = require(DTRACE_PATH);
                assert.strictEqual(a, b);
                assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
                assert.strictEqual(fake.provider.enable.callCount, 1);
            } finally {
                Module._load = originalLoad;
                if (saved) {
                    require.cache[DTRACE_PATH] = saved;
                } else {
                    delete require.cache[DTRACE_PATH];
                }
            }
        });
    });
});
