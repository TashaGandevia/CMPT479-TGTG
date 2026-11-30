var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
    }

    function throwing() {
        throw new Error('no dtrace');
    }

    function makeFake() {
        var fake = {
            addProbe: sinon.spy(function () {
                return { fire: function () {} };
            }),
            enable: sinon.spy()
        };
        fake.create = sinon.spy(function () {
            return fake;
        });
        return fake;
    }

    afterEach(function () {
        if (Module._load !== origLoad && Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var p = loadFresh(throwing);
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.disable();
                p.removeProbe();
            });
        });

        it('registers all probes in _rstfy_probes with fire functions',
            function () {
            var p = loadFresh(throwing);
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    p._rstfy_probes[n].fire();
                });
            });
        });

        it('addProbe fallback returns an object with fire', function () {
            var p = loadFresh(throwing);
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return { createDTraceProvider: fake.create };
            });
            assert.strictEqual(p, fake);
            assert.ok(fake.create.calledOnce);
            assert.strictEqual(fake.create.firstCall.args[0], 'restify');
        });

        it('adds each probe with name first and enables once', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return { createDTraceProvider: fake.create };
            });
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                assert.strictEqual(p._rstfy_probes[args[0]],
                    fake.addProbe.returnValues[i]);
            });
            assert.ok(fake.enable.calledOnce);
        });

        it('enables after probes are added', function () {
            var fake = makeFake();
            loadFresh(function () {
                return { createDTraceProvider: fake.create };
            });
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });
    });

    describe('nextId', function () {
        it('returns increasing ids starting at 1', function () {
            var p = loadFresh(throwing);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh(throwing);
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('re-evaluates after cache is cleared', function () {
            var a = loadFresh(throwing);
            a.nextId();
            var b = loadFresh(throwing);
            assert.notStrictEqual(a, b);
        });
    });
});
