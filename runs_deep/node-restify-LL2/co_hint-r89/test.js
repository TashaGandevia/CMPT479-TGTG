const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeDtraceModule) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeDtraceModule instanceof Error) {
                throw fakeDtraceModule;
            }
            return fakeDtraceModule;
        }
        return origLoad.apply(Module, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeDtrace() {
    const provider = {
        addProbe: sinon.spy(function (name) {
            return { name: name, fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy()
    };
    const mod = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { provider: provider, mod: mod };
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named restify and returns it', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.mod);
            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.mod.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe, stores them and enables once', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.mod);
            const calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (c) {
                const name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(c.args.length > 1, 'probe has argument types');
                assert.strictEqual(
                    result._rstfy_probes[name],
                    c.returnValue
                );
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after probes are added', function () {
            const fake = makeFakeDtrace();
            loadFresh(fake.mod);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadFresh(new Error('not installed'));
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            const result = loadFresh(new Error('not installed'));
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof result._rstfy_probes[n].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            const mod = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            const result = loadFresh(mod);
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('is added to the provider and increments', function () {
            const result = loadFresh(new Error('nope'));
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('is added to a real-style provider too', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(fake.mod);
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
        });

        it('keeps separate counters across fresh module loads', function () {
            const first = loadFresh(new Error('nope'));
            first.nextId();
            first.nextId();
            const second = loadFresh(new Error('nope'));
            assert.strictEqual(second.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(new Error('nope'));
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-register probes on repeated require', function () {
            const fake = makeFakeDtrace();
            loadFresh(fake.mod);
            const count = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
