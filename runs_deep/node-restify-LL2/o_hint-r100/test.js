'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        if (loadStub) {
            loadStub.restore();
        }
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return origLoad.apply(this, arguments);
        });
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });

        it('first id from a fresh module is 1', function () {
            assert.strictEqual(provider.nextId(), 1);
        });

        it('returns the same provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var provider;

        beforeEach(function () {
            fake = makeFakeDtrace();
            provider = freshRequire(function () {
                return fake.dtrace;
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes), names);
        });

        it('passes argument types after probe name', function () {
            fake.provider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores probes returned by addProbe', function () {
            fake.provider.addProbe.args.forEach(function (a, i) {
                var ret = fake.provider.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[a[0]], ret);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.strictEqual(fake.provider.enable.callCount, 1);
                var lastAdd = fake.provider.addProbe.lastCall;
                assert.ok(fake.provider.enable.calledAfter(lastAdd));
            });

        it('defines nextId on the provider', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('does not re-create provider on second require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
