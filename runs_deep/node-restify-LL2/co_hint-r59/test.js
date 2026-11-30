const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const provider = freshLoad(function () {
                throw new Error('Cannot find module');
            });
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('registers probes with fire functions', function () {
            const provider = freshLoad(function () {
                throw new Error('nope');
            });
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.strictEqual(provider._rstfy_probes[n].fire(), undefined);
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            const provider = freshLoad(function () {
                throw new Error('nope');
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            const probes = [];
            const fake = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            return { fake: fake, probes: probes };
        }

        it('creates provider named restify and enables it once', function () {
            const f = makeFake();
            const create = sinon.stub().returns(f.fake);
            const provider = freshLoad(function () {
                return { createDTraceProvider: create };
            });
            assert.strictEqual(provider, f.fake);
            assert.ok(create.calledOnce);
            assert.ok(create.calledWith('restify'));
            assert.ok(f.fake.enable.calledOnce);
        });

        it('adds each probe by name and stores it in _rstfy_probes',
            function () {
                const f = makeFake();
                const provider = freshLoad(function () {
                    return { createDTraceProvider: function () {
                        return f.fake;
                    } };
                });
                const names = Object.keys(provider._rstfy_probes);
                assert.ok(names.length > 0);
                assert.strictEqual(f.fake.addProbe.callCount, names.length);
                names.forEach(function (n, i) {
                    const call = f.fake.addProbe.getCall(i);
                    assert.strictEqual(call.args[0], n);
                    assert.ok(call.args.length > 1);
                    assert.strictEqual(provider._rstfy_probes[n],
                        f.probes[i]);
                });
                assert.ok(f.fake.addProbe.alwaysCalledOn(f.fake));
            });

        it('adds probes before enabling', function () {
            const f = makeFake();
            freshLoad(function () {
                return { createDTraceProvider: function () {
                    return f.fake;
                } };
            });
            assert.ok(f.fake.addProbe.lastCall.calledBefore(
                f.fake.enable.firstCall));
        });

        it('attaches a working nextId', function () {
            const f = makeFake();
            const provider = freshLoad(function () {
                return { createDTraceProvider: function () {
                    return f.fake;
                } };
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = freshLoad(function () {
                throw new Error('nope');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            first.nextId();
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
