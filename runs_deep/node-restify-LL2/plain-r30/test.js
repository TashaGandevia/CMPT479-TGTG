const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function freshRequire(dtraceBehavior) {
        delete require.cache[MODULE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(MODULE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function () {
                const probe = { fire: sinon.spy(), args: arguments };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace, provider, probes };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds nextId which increments by one', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });

        it('first nextId value is 1 on a fresh load', function () {
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let provider;

        beforeEach(function () {
            fake = makeFakeDtrace();
            provider = freshRequire(function () {
                return fake.dtrace;
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name as the first argument', function () {
            const calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fake.provider);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const calls = fake.provider.addProbe.getCalls();
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (call) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('attaches a working nextId', function () {
            const a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('uses the same probe names as the fallback provider', function () {
            const names = Object.keys(provider._rstfy_probes).sort();
            const fallback = freshRequire(function () {
                throw new Error('missing');
            });
            assert.deepStrictEqual(
                Object.keys(fallback._rstfy_probes).sort(),
                names
            );
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = freshRequire(function () {
                throw new Error('missing');
            });
            const second = require(MODULE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
