const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const originalLoad = Module._load;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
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

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify', function () {
            const fake = makeFakeDtrace();
            const result = freshRequire(function () {
                return fake.dtrace;
            });
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            const fake = makeFakeDtrace();
            const result = freshRequire(function () {
                return fake.dtrace;
            });
            const calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            const names = calls.map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            calls.forEach(function (c) {
                assert.strictEqual(
                    result._rstfy_probes[c.args[0]],
                    c.returnValue
                );
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeDtrace();
            freshRequire(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            const fake = makeFakeDtrace();
            const result = freshRequire(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            const result = freshRequire(failing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (k) {
                    assert.strictEqual(typeof result[k], 'function', k);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = freshRequire(failing);
            const probe = result.addProbe('x', 'char *');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            const result = freshRequire(failing);
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            const result = freshRequire(function () {
                throw new Error('nope');
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps independent counters per fresh module load', function () {
            const a = freshRequire(function () {
                throw new Error('nope');
            });
            a.nextId();
            a.nextId();
            const b = freshRequire(function () {
                throw new Error('nope');
            });
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const first = freshRequire(function () {
                throw new Error('nope');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
