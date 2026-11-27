'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function loadFresh(providerBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior();
        }
        return origLoad.apply(Module, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeProvider() {
    var provider = {
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        fire: sinon.spy(),
        removeProbe: sinon.spy(),
        disable: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { provider: provider, dtrace: dtrace };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('no dtrace-provider');
            });
        });

        it('returns a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('adds a nextId function producing incrementing ids from 1',
            function () {
                assert.strictEqual(typeof provider.nextId, 'function');
                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
                assert.strictEqual(provider.nextId(), 3);
            });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var result;

        beforeEach(function () {
            fake = makeFakeProvider();
            result = loadFresh(function () {
                return fake.dtrace;
            });
        });

        it('creates the provider named "restify" and returns it', function () {
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, keys.length);
            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(names.sort(), keys.slice().sort());
        });

        it('passes probe argument types after the name', function () {
            fake.provider.addProbe.args.forEach(function (args) {
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probes returned by addProbe', function () {
            fake.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(
                    result._rstfy_probes[args[0]],
                    fake.provider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fake.provider.enable.calledOnce);
                assert.ok(fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall));
            });

        it('attaches nextId', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            first.nextId();
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
