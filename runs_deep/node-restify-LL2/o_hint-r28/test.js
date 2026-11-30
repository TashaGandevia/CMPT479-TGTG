var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var savedCache;

    function loadFresh(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (typeof dtraceProviderImpl === 'function') {
                    return dtraceProviderImpl();
                }
                throw new Error('Cannot find module dtrace-provider');
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = originalLoad;
        }
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a fallback provider with the expected API', function () {
            var p = loadFresh(null);
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var p = loadFresh(null);
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                                   'function');
                // should not throw
                p._rstfy_probes[n].fire(function () {});
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = loadFresh(null);
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;

        function makeFake() {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return {name: name, fire: function () {}};
                }),
                enable: sinon.spy()
            };
            createStub = sinon.spy(function () {
                return fake;
            });
            return {createDTraceProvider: createStub};
        }

        it('creates a provider named restify', function () {
            var p = loadFresh(makeFake);
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(p, fake);
        });

        it('adds each probe with name first and enables once', function () {
            var p = loadFresh(makeFake);
            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(fake.enable.calledOnce);
            var keys = Object.keys(p._rstfy_probes);
            assert.strictEqual(keys.length, fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
                assert.strictEqual(p._rstfy_probes[args[0]].name, args[0]);
            });
        });

        it('enable is called after all probes are added', function () {
            loadFresh(makeFake);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.addProbe));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var p = loadFresh(null);
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('keeps state per fresh module load', function () {
            var p1 = loadFresh(null);
            p1.nextId();
            p1.nextId();
            var p2 = loadFresh(null);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var p = loadFresh(null);
            var again = require('../lib/dtrace.js');
            assert.strictEqual(p, again);
            assert.strictEqual(p.nextId() + 1, again.nextId());
        });
    });
});
