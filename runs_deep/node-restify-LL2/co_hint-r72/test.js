const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeDtrace) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace instanceof Error) {
                throw fakeDtrace;
            }
            return fakeDtrace;
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('returns a fallback no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('registers probes in _rstfy_probes with fire functions', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let created;
        let provider;

        beforeEach(function () {
            created = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            fake = {
                createDTraceProvider: sinon.spy(function () {
                    return created;
                })
            };
            provider = loadFresh(fake);
        });

        it('creates a provider named restify', function () {
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, created);
        });

        it('adds each probe with its name first and stores the result', function () {
            const calls = created.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length > 1);
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('calls enable exactly once, after adding probes', function () {
            assert.ok(created.enable.calledOnce);
            assert.ok(
                created.addProbe.lastCall.calledBefore(created.enable.firstCall)
            );
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('does not re-initialise on repeated require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.ok(created.enable.calledOnce);
        });
    });
});
