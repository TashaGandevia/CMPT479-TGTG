const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');
const EXPECTED_PROBES = [
    'route-start',
    'route-done',
    'handler-start',
    'handler-done'
];

function loadFresh(dtraceBehavior) {
    delete require.cache[MODULE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(MODULE_PATH);
    } finally {
        stub.restore();
        delete require.cache[MODULE_PATH];
    }
}

function throwingDtrace() {
    throw new Error('Cannot find module dtrace-provider');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a fallback provider with the noop interface', function () {
            const provider = loadFresh(throwingDtrace);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = loadFresh(throwingDtrace);
            const p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all the restify probes in _rstfy_probes', function () {
            const provider = loadFresh(throwingDtrace);
            assert.ok(provider._rstfy_probes);
            EXPECTED_PROBES.forEach(function (name) {
                assert.ok(provider._rstfy_probes[name], 'missing probe ' + name);
                assert.strictEqual(
                    typeof provider._rstfy_probes[name].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing integers starting at 1', function () {
            const provider = loadFresh(throwingDtrace);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            const probes = [];
            const fake = {
                addProbe: sinon.spy(function addProbe() {
                    const probe = { fire: sinon.spy() };
                    probes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            const dtrace = {
                createDTraceProvider: sinon.spy(function create() {
                    return fake;
                })
            };
            return { dtrace: dtrace, fake: fake, probes: probes };
        }

        it('creates a provider named "restify"', function () {
            const f = makeFake();
            const provider = loadFresh(function () {
                return f.dtrace;
            });
            assert.ok(f.dtrace.createDTraceProvider.calledOnce);
            assert.ok(f.dtrace.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(provider, f.fake);
        });

        it('adds each probe with its name as the first argument', function () {
            const f = makeFake();
            loadFresh(function () {
                return f.dtrace;
            });
            const names = f.fake.addProbe.args.map(function (a) {
                return a[0];
            });
            EXPECTED_PROBES.forEach(function (name) {
                assert.ok(names.indexOf(name) !== -1, 'missing ' + name);
            });
            f.fake.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1, 'probe should have argument types');
            });
        });

        it('stores the returned probes in _rstfy_probes', function () {
            const f = makeFake();
            const provider = loadFresh(function () {
                return f.dtrace;
            });
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, f.fake.addProbe.callCount);
            names.forEach(function (name, i) {
                assert.strictEqual(provider._rstfy_probes[name], f.probes[i]);
            });
        });

        it('enables the provider once, after probes are added', function () {
            const f = makeFake();
            loadFresh(function () {
                return f.dtrace;
            });
            assert.ok(f.fake.enable.calledOnce);
            assert.ok(
                f.fake.enable.calledAfter(
                    f.fake.addProbe.lastCall.args ? f.fake.addProbe : f.fake.addProbe
                )
            );
        });

        it('adds nextId to the provider', function () {
            const f = makeFake();
            const provider = loadFresh(function () {
                return f.dtrace;
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            const provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes['route-start']);
            assert.strictEqual(
                typeof provider._rstfy_probes['route-start'].fire,
                'function'
            );
        });
    });

    describe('static behaviour', function () {
        it('returns the same provider on repeated requires', function () {
            const first = loadFresh(throwingDtrace);
            delete require.cache[MODULE_PATH];
            const a = require(MODULE_PATH);
            const b = require(MODULE_PATH);
            assert.strictEqual(a, b);
            assert.notStrictEqual(a, first);
        });
    });
});
