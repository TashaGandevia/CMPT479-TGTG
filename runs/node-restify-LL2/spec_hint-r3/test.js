const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    let originalLoad;

    function clearCache() {
        delete require.cache[MODULE_PATH];
    }

    // mode: 'fake' => dtrace-provider is a fake; 'throw' => require throws
    function loadFresh(mode, fakeDtrace) {
        clearCache();
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (mode === 'throw') {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtrace;
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        it('creates the "restify" provider and returns it', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh('fake', fake);

            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('adds probes with name first followed by type args', function () {
            const fake = makeFakeDtrace();
            loadFresh('fake', fake);

            assert.ok(fake.provider.addProbe.callCount > 0);
            fake.provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores each created probe in _rstfy_probes by name', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh('fake', fake);

            const names = fake.provider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            fake.provider.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(result._rstfy_probes[call.args[0]],
                    fake.provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider once, after probes are added', function () {
            const fake = makeFakeDtrace();
            loadFresh('fake', fake);

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });

        it('attaches a nextId function', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh('fake', fake);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('returns a no-op fallback provider', function () {
            const result = loadFresh('throw');

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('addProbe on fallback returns an object with fire', function () {
            const result = loadFresh('throw');
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers fallback probes in _rstfy_probes', function () {
            const result = loadFresh('throw');

            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            const result = loadFresh('throw');
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('nextId', function () {
        it('starts at 1 and increments by one each call', function () {
            const result = loadFresh('throw');

            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns strictly increasing positive integers', function () {
            const result = loadFresh('throw');

            let prev = 0;
            for (let i = 0; i < 100; i++) {
                const id = result.nextId();
                assert.ok(Number.isInteger(id));
                assert.ok(id > prev);
                prev = id;
            }
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh('throw');
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('creates a new provider after the module cache is cleared',
            function () {
                const first = loadFresh('throw');
                const second = loadFresh('throw');
                assert.notStrictEqual(first, second);
            });
    });
});
