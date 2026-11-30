const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve(path.join('..', 'lib', 'dtrace.js'));

describe('lib/dtrace exportStaticProvider', function () {
    let loadStub;
    let originalLoad;

    beforeEach(function () {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(handler) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return handler();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    function makeFakeDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function () {
                const probe = { fire: sinon.spy(), name: arguments[0] };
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

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            const result = require(DTRACE_PATH);

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            const result = require(DTRACE_PATH);

            assert.ok(fake.provider.addProbe.callCount > 0);
            const names = fake.provider.addProbe.args.map((a) => a[0]);
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
                assert.ok(n.length > 0);
            });
            assert.strictEqual(new Set(names).size, names.length);

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            const result = require(DTRACE_PATH);

            Object.keys(result._rstfy_probes).forEach(function (name) {
                const probe = result._rstfy_probes[name];
                assert.strictEqual(probe.name, name);
                assert.ok(fake.probes.indexOf(probe) !== -1);
            });
        });

        it('passes probe argument types after the name', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            require(DTRACE_PATH);

            fake.provider.addProbe.args.forEach(function (args) {
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            require(DTRACE_PATH);

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function to the provider', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            const result = require(DTRACE_PATH);

            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const result = require(DTRACE_PATH);

            assert.strictEqual(typeof result, 'object');
            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = require(DTRACE_PATH);

            const probe = result.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(() => probe.fire());
        });

        it('populates _rstfy_probes with fireable probes', function () {
            const result = require(DTRACE_PATH);

            assert.strictEqual(typeof result._rstfy_probes, 'object');
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
                assert.doesNotThrow(() => result._rstfy_probes[k].fire());
            });
        });

        it('no-op methods do not throw', function () {
            const result = require(DTRACE_PATH);

            assert.doesNotThrow(() => result.fire());
            assert.doesNotThrow(() => result.enable());
            assert.doesNotThrow(() => result.removeProbe());
            assert.doesNotThrow(() => result.disable());
        });
    });

    describe('nextId', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('no dtrace');
            });
        });

        it('returns sequential ids starting at 1', function () {
            const result = require(DTRACE_PATH);

            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns strictly increasing positive integers', function () {
            const result = require(DTRACE_PATH);

            let prev = 0;
            for (let i = 0; i < 100; i++) {
                const id = result.nextId();
                assert.ok(Number.isInteger(id));
                assert.strictEqual(id, prev + 1);
                prev = id;
            }
        });

        it('keeps independent counters across fresh module loads', function () {
            const first = require(DTRACE_PATH);
            first.nextId();
            first.nextId();

            delete require.cache[DTRACE_PATH];
            const second = require(DTRACE_PATH);

            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('no dtrace');
            });

            const a = require(DTRACE_PATH);
            const b = require(DTRACE_PATH);

            assert.strictEqual(a, b);
        });

        it('only creates the provider once per module load', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(() => fake.dtrace);

            require(DTRACE_PATH);
            require(DTRACE_PATH);

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
