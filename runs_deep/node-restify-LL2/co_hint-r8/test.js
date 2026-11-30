const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithMock(mockModuleOrError) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (mockModuleOrError instanceof Error) {
                    throw mockModuleOrError;
                }
                return mockModuleOrError;
            }
            return originalLoad.apply(this, arguments);
        };
        const result = require(DTRACE_PATH);
        Module._load = originalLoad;
        return result;
    }

    function makeMockProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, dtrace: dtrace };
    }

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and returns it', function () {
            const m = makeMockProvider();
            const result = loadWithMock(m.dtrace);

            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, m.provider);
        });

        it('registers each probe and stores it in _rstfy_probes', function () {
            const m = makeMockProvider();
            const result = loadWithMock(m.dtrace);

            assert.ok(m.provider.addProbe.callCount > 0);
            const names = m.provider.addProbe.getCalls().map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            m.provider.addProbe.getCalls().forEach(function (c) {
                assert.strictEqual(
                    result._rstfy_probes[c.args[0]].name,
                    c.args[0]
                );
                assert.strictEqual(c.thisValue, m.provider);
            });
        });

        it('enables the provider once, after adding probes', function () {
            const m = makeMockProvider();
            loadWithMock(m.dtrace);

            assert.strictEqual(m.provider.enable.callCount, 1);
            assert.ok(
                m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            const m = makeMockProvider();
            const result = loadWithMock(m.dtrace);

            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const m = makeMockProvider();
            const first = loadWithMock(m.dtrace);
            const second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadWithMock(new Error('Cannot find module'));

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function', fn);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadWithMock(new Error('nope'));
            const p = result.addProbe('x');

            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            const result = loadWithMock(new Error('nope'));

            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides a working nextId', function () {
            const result = loadWithMock(new Error('nope'));

            assert.strictEqual(typeof result.nextId, 'function');
            const first = result.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('also falls back when createDTraceProvider throws', function () {
            const result = loadWithMock({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
