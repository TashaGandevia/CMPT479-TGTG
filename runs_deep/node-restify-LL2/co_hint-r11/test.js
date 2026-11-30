const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    const originalLoad = Module._load;
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeProvider() {
    const provider = {
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy(), name: arguments[0] };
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
        let fake;
        let createSpy;
        let provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fake;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            assert.ok(fake.addProbe.callCount > 0);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(provider._rstfy_probes[args[0]]);
            });
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same singleton on repeated require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('provides nextId incrementing from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
