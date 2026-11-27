const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeDtrace) {
    const originalLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace instanceof Error) {
                throw fakeDtrace;
            }
            return fakeDtrace;
        }
        return originalLoad.apply(this, arguments);
    });
    delete require.cache[DTRACE_PATH];
    try {
        return require('../lib/dtrace.js');
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let fakeDtrace;
        let provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            fakeDtrace = {
                createDTraceProvider: sinon.stub().returns(fakeProvider)
            };
            provider = loadFresh(fakeDtrace);
        });

        it('creates a provider named restify and returns it', function () {
            assert.strictEqual(fakeDtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fakeDtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers probes with name first followed by arg types', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            const names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.ok(names.indexOf('route-start') !== -1);
            assert.ok(names.indexOf('route-done') !== -1);
        });

        it('stores each created probe in _rstfy_probes', function () {
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                fakeProvider.addProbe.args
                    .map(function (a) {
                        return a[0];
                    })
                    .sort()
            );
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
            assert.strictEqual(fakeDtrace.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('populates _rstfy_probes with probes that have a fire function', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
                assert.strictEqual(provider._rstfy_probes[n].fire(), undefined);
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('provides nextId starting at 1 and incrementing', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same object on repeated requires', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const provider = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
