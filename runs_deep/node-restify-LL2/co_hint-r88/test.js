const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(stubFn) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return stubFn();
        }
        return origLoad.apply(this, arguments);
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
        fire: sinon.spy(),
        removeProbe: sinon.spy()
    };
    const dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            const fake = makeFakeDtrace();
            const result = freshLoad(() => fake.dtrace);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeDtrace();
            const result = freshLoad(() => fake.dtrace);
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, keys.length);
            fake.provider.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(keys.indexOf(name) !== -1);
                assert.strictEqual(result._rstfy_probes[name].name, name);
                // the remaining args are the probe argument types
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeDtrace();
            freshLoad(() => fake.dtrace);
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            const fake = makeFakeDtrace();
            const result = freshLoad(() => fake.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const result = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.disable(), undefined);
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = load();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('still populates _rstfy_probes with fireable probes', function () {
            const result = load();
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
            });
        });

        it('provides nextId', function () {
            const result = load();
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            const fake = makeFakeDtrace();
            const result = freshLoad(() => fake.dtrace);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps state per module instance', function () {
            const a = freshLoad(() => makeFakeDtrace().dtrace);
            a.nextId();
            a.nextId();
            const b = freshLoad(() => makeFakeDtrace().dtrace);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            const fake = makeFakeDtrace();
            const first = freshLoad(() => fake.dtrace);
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
