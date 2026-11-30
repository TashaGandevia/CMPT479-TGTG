const assert = require('assert');
const Module = require('module');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadWithDtraceProvider(fakeProvider) {
    // fakeProvider: either an object (returned for require) or an Error (thrown)
    const originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (fakeProvider instanceof Error) {
                throw fakeProvider;
            }
            return fakeProvider;
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeDtrace() {
    const state = {
        createdWith: [],
        addProbeCalls: [],
        enableCalls: 0,
        provider: null
    };
    const provider = {
        addProbe: function addProbe() {
            const args = Array.prototype.slice.call(arguments);
            const probe = { name: args[0], fire: function () {} };
            state.addProbeCalls.push({
                args: args,
                self: this,
                probe: probe
            });
            return probe;
        },
        enable: function enable() {
            state.enableCalls++;
        },
        fire: function () {},
        removeProbe: function () {},
        disable: function () {}
    };
    state.provider = provider;
    state.module = {
        createDTraceProvider: function (name) {
            state.createdWith.push(name);
            return provider;
        }
    };
    return state;
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify" and returns it', function () {
            const fake = makeFakeDtrace();
            const result = loadWithDtraceProvider(fake.module);

            assert.deepStrictEqual(fake.createdWith, ['restify']);
            assert.strictEqual(result, fake.provider);
        });

        it('adds every probe and registers them in _rstfy_probes', function () {
            const fake = makeFakeDtrace();
            const result = loadWithDtraceProvider(fake.module);

            assert.ok(fake.addProbeCalls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.addProbeCalls.length
            );

            fake.addProbeCalls.forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.self, fake.provider);
                assert.strictEqual(result._rstfy_probes[name], call.probe);
            });
        });

        it('enables the provider exactly once', function () {
            const fake = makeFakeDtrace();
            loadWithDtraceProvider(fake.module);
            assert.strictEqual(fake.enableCalls, 1);
        });

        it('adds nextId which returns increasing ids', function () {
            const fake = makeFakeDtrace();
            const result = loadWithDtraceProvider(fake.module);

            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadWithDtraceProvider(new Error('not found'));

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.disable();
                result.removeProbe();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadWithDtraceProvider(new Error('not found'));
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            const result = loadWithDtraceProvider(new Error('not found'));
            const names = Object.keys(result._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            const result = loadWithDtraceProvider(new Error('not found'));
            const a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadWithDtraceProvider(new Error('not found'));
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('shares id sequence across requires', function () {
            const first = loadWithDtraceProvider(new Error('not found'));
            const a = first.nextId();
            const second = require(DTRACE_PATH);
            assert.strictEqual(second.nextId(), a + 1);
        });
    });
});
