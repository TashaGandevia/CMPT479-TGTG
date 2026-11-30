const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadStub;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon
            .stub(Module, '_load')
            .callsFake(function (request) {
                if (request === 'dtrace-provider') {
                    return dtraceBehaviour();
                }
                return originalLoad.apply(this, arguments);
            });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
        }
    }

    function makeFakeDtrace() {
        const added = [];
        const provider = {
            addProbe: sinon.spy(function (name) {
                const probe = { name: name, fire: sinon.spy() };
                added.push(probe);
                return probe;
            }),
            enable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, added: added };
    }

    afterEach(function () {
        if (loadStub && loadStub.restore && Module._load === loadStub) {
            loadStub.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and enables it once', function () {
            const fake = makeFakeDtrace();
            const provider = freshRequire(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeDtrace();
            const provider = freshRequire(function () {
                return fake.dtrace;
            });

            const calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);

            const names = calls.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );

            fake.added.forEach(function (probe) {
                assert.strictEqual(provider._rstfy_probes[probe.name], probe);
            });
        });

        it('enables the provider after all probes are added', function () {
            const fake = makeFakeDtrace();
            freshRequire(function () {
                return fake.dtrace;
            });
            const lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds a working nextId function', function () {
            const fake = makeFakeDtrace();
            const provider = freshRequire(function () {
                return fake.dtrace;
            });

            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const provider = loadFallback();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = loadFallback();
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const provider = loadFallback();
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire, 'function');
            });
        });

        it('provides nextId that increments from 1', function () {
            const provider = loadFallback();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const fake = makeFakeDtrace();
            const first = freshRequire(function () {
                return fake.dtrace;
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
