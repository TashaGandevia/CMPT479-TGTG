var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWith(dtraceBehavior) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
    }

    function makeFake() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib };
    }

    afterEach(function () {
        if (loadStub && loadStub.restore && Module._load !== origLoad) {
            loadStub.restore();
        }
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFake();
            var result = loadWith(function () { return fake.lib; });

            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe, keyed by name, and enables once',
            function () {
            var fake = makeFake();
            var result = loadWith(function () { return fake.lib; });

            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.provider.addProbe.callCount);

            fake.provider.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(
                    result._rstfy_probes[name],
                    fake.provider.addProbe.returnValues[i]);
            });
        });

        it('enables after all probes are added', function () {
            var fake = makeFake();
            loadWith(function () { return fake.lib; });
            var last = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(last));
        });

        it('nextId returns incrementing positive integers', function () {
            var fake = makeFake();
            var result = loadWith(function () { return fake.lib; });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = loadWith(failing);

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
            var result = loadWith(failing);
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var result = loadWith(failing);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                                   'function');
            });
        });

        it('adds nextId which increments', function () {
            var result = loadWith(failing);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var first = loadWith(function () { return fake.lib; });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
