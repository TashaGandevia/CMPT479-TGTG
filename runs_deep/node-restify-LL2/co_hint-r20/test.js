'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadDtrace(dtraceProviderImpl) {
    var originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];

    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (dtraceProviderImpl instanceof Error) {
                throw dtraceProviderImpl;
            }
            return dtraceProviderImpl;
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    }
}

function makeMockProvider() {
    var provider = {
        addProbe: sinon.spy(function (name) {
            return { name: name, fire: sinon.spy() };
        }),
        enable: sinon.spy()
    };
    var mod = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { provider: provider, mod: mod };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var m = makeMockProvider();
            var result = loadDtrace(m.mod);
            assert.ok(m.mod.createDTraceProvider.calledOnce);
            assert.strictEqual(m.mod.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, m.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var m = makeMockProvider();
            var result = loadDtrace(m.mod);
            assert.ok(m.provider.addProbe.callCount > 0);
            var names = m.provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
        });

        it('stores returned probes in _rstfy_probes', function () {
            var m = makeMockProvider();
            var result = loadDtrace(m.mod);
            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once', function () {
            var m = makeMockProvider();
            loadDtrace(m.mod);
            assert.ok(m.provider.enable.calledOnce);
        });

        it('enables after all probes are added', function () {
            var m = makeMockProvider();
            loadDtrace(m.mod);
            assert.ok(m.provider.enable.calledAfter(
                m.provider.addProbe.lastCall));
        });

        it('adds a nextId function', function () {
            var m = makeMockProvider();
            var result = loadDtrace(m.mod);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider fails to load', function () {
        it('falls back to a no-op provider', function () {
            var result = loadDtrace(new Error('not found'));
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof result[k], 'function', k);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.removeProbe();
                result.disable();
                result.enable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadDtrace(new Error('not found'));
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes with fire functions', function () {
            var result = loadDtrace(new Error('not found'));
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            var result = loadDtrace({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });

    describe('nextId', function () {
        it('returns increasing ids starting at 1', function () {
            var result = loadDtrace(new Error('nope'));
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps ids independent per fresh module load', function () {
            var a = loadDtrace(new Error('nope'));
            a.nextId();
            a.nextId();
            var b = loadDtrace(new Error('nope'));
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            delete require.cache[DTRACE_PATH];
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(typeof a.nextId, 'function');
        });
    });
});
