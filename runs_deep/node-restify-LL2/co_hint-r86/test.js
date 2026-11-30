const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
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

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const provider = freshRequire(function () {
                throw new Error('Cannot find module');
            });
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof provider[k], 'function', k);
            });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('registers every probe in _rstfy_probes', function () {
            const provider = freshRequire(function () {
                throw new Error('nope');
            });
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            const provider = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('fail');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            const fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            const create = sinon.stub().returns(fake);
            return { fake: fake, create: create };
        }

        it('creates a provider named restify', function () {
            const f = makeFake();
            const provider = freshRequire(function () {
                return { createDTraceProvider: f.create };
            });
            assert.strictEqual(provider, f.fake);
            assert.ok(f.create.calledOnce);
            assert.strictEqual(f.create.firstCall.args[0], 'restify');
        });

        it('adds each probe once and stores the result', function () {
            const f = makeFake();
            const provider = freshRequire(function () {
                return { createDTraceProvider: f.create };
            });
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(f.fake.addProbe.callCount, names.length);
            f.fake.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    call.returnValue);
            });
        });

        it('enables the provider after adding probes', function () {
            const f = makeFake();
            freshRequire(function () {
                return { createDTraceProvider: f.create };
            });
            assert.ok(f.fake.enable.calledOnce);
            assert.ok(f.fake.enable.calledAfter(f.fake.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns increasing integers', function () {
            const provider = freshRequire(function () {
                throw new Error('nope');
            });
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.ok(Number.isInteger(a));
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('is shared across requires of the cached module', function () {
            const provider = freshRequire(function () {
                throw new Error('nope');
            });
            const a = provider.nextId();
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(again.nextId(), a + 1);
        });

        it('starts a fresh counter on a fresh module load', function () {
            const p1 = freshRequire(function () {
                throw new Error('nope');
            });
            const first = p1.nextId();
            p1.nextId();
            const p2 = freshRequire(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), first);
        });
    });
});
