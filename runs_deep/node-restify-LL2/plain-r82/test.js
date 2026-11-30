const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;
    let loadStub;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    function makeFakeDtrace() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and exports it', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            const exported = require('../lib/dtrace.js');

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(exported, fake.provider);
        });

        it('registers every probe with its name as first argument', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            const exported = require('../lib/dtrace.js');

            const callCount = fake.provider.addProbe.callCount;
            assert.ok(callCount > 0);

            const names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.strictEqual(new Set(names).size, names.length);

            assert.deepStrictEqual(
                Object.keys(exported._rstfy_probes).sort(),
                names.slice().sort()
            );

            names.forEach(function (n, i) {
                const result = fake.provider.addProbe.returnValues[i];
                assert.strictEqual(exported._rstfy_probes[n], result);
            });
        });

        it('calls addProbe with the provider as this', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            require('../lib/dtrace.js');

            assert.ok(fake.provider.addProbe.alwaysCalledOn(fake.provider));
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            require('../lib/dtrace.js');

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns incrementing ids from 1', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            const exported = require('../lib/dtrace.js');

            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
            assert.strictEqual(exported.nextId(), 3);
        });

        it('returns the same provider on repeated require (no re-init)', function () {
            const fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            const a = require('../lib/dtrace.js');
            const b = require('../lib/dtrace.js');

            assert.strictEqual(a, b);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function stubFailure() {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            stubFailure();

            const exported = require('../lib/dtrace.js');

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof exported[m], 'function', m);
                }
            );
            assert.strictEqual(exported.enable(), undefined);
            assert.strictEqual(exported.fire(), undefined);
            assert.strictEqual(exported.removeProbe(), undefined);
            assert.strictEqual(exported.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            stubFailure();

            const exported = require('../lib/dtrace.js');
            const probe = exported.addProbe('x', 'int');

            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            stubFailure();

            const exported = require('../lib/dtrace.js');
            const names = Object.keys(exported._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof exported._rstfy_probes[n].fire, 'function');
                exported._rstfy_probes[n].fire(function () {
                    return [];
                });
            });
        });

        it('still provides nextId', function () {
            stubFailure();

            const exported = require('../lib/dtrace.js');

            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });

        it('returns the same object on repeated require', function () {
            stubFailure();

            const a = require('../lib/dtrace.js');
            const b = require('../lib/dtrace.js');

            assert.strictEqual(a, b);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            const exported = require('../lib/dtrace.js');

            assert.strictEqual(typeof exported.enable, 'function');
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(typeof exported._rstfy_probes, 'object');
            assert.strictEqual(exported.nextId(), 1);
        });
    });
});
