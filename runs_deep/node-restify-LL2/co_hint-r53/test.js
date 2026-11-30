const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

/**
 * Load a fresh copy of lib/dtrace.js, intercepting require('dtrace-provider').
 * @param {Function|null} factory - called in place of dtrace-provider's
 *   createDTraceProvider; if null, require('dtrace-provider') throws.
 */
function loadFresh(factory) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (!factory) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return { createDTraceProvider: factory };
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

function makeMockProvider() {
    const provider = {
        probes: [],
        addProbe: sinon.spy(function () {
            const probe = { fire: sinon.spy(), name: arguments[0] };
            provider.probes.push(probe);
            return probe;
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        fire: sinon.spy()
    };
    return provider;
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify"', function () {
            const mock = makeMockProvider();
            const factory = sinon.spy(function () {
                return mock;
            });
            const result = loadFresh(factory);
            assert.strictEqual(factory.callCount, 1);
            assert.strictEqual(factory.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock);
        });

        it('registers every probe via addProbe with name first', function () {
            const mock = makeMockProvider();
            const result = loadFresh(function () {
                return mock;
            });
            assert.ok(mock.addProbe.callCount > 0);
            const names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, mock.addProbe.callCount);
            mock.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(names.indexOf(call.args[0]) !== -1);
                // remaining args are probe argument type descriptors
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const mock = makeMockProvider();
            const result = loadFresh(function () {
                return mock;
            });
            Object.keys(result._rstfy_probes).forEach(function (name) {
                const probe = result._rstfy_probes[name];
                assert.strictEqual(probe.name, name);
                assert.ok(mock.probes.indexOf(probe) !== -1);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const mock = makeMockProvider();
            loadFresh(function () {
                return mock;
            });
            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(mock.enable.calledAfter(mock.addProbe.lastCall));
        });
    });

    describe('without dtrace-provider (fallback)', function () {
        it('returns a no-op provider', function () {
            const result = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.disable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
        });

        it('populates _rstfy_probes with firable stub probes', function () {
            const result = loadFresh(null);
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('also falls back if createDTraceProvider throws', function () {
            const result = loadFresh(function () {
                throw new Error('boom');
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('is a function returning sequential ids starting at 1', function () {
            const result = loadFresh(null);
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps independent counters per fresh load', function () {
            const a = loadFresh(null);
            a.nextId();
            a.nextId();
            const b = loadFresh(null);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same object on repeated require', function () {
            const first = loadFresh(null);
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            first.nextId();
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
