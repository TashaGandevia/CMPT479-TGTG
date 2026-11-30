'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return origLoad.apply(Module, arguments);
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
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns a probe with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers every probe in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds nextId which yields increasing ids starting at 1',
            function () {
                assert.strictEqual(typeof provider.nextId, 'function');
                var a = provider.nextId();
                var b = provider.nextId();
                var c = provider.nextId();
                assert.strictEqual(a, 1);
                assert.strictEqual(b, 2);
                assert.strictEqual(c, 3);
            });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var fake;
        var createStub;
        var addProbeStub;
        var enableStub;

        beforeEach(function () {
            addProbeStub = sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            });
            enableStub = sinon.spy();
            fake = {
                addProbe: addProbeStub,
                enable: enableStub,
                fire: function () {}
            };
            createStub = sinon.spy(function () {
                return fake;
            });
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(addProbeStub.callCount > 0);
            assert.strictEqual(addProbeStub.callCount,
                Object.keys(provider._rstfy_probes).length);
            addProbeStub.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(provider._rstfy_probes[args[0]]);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('calls addProbe with the provider as this', function () {
            assert.ok(addProbeStub.alwaysCalledOn(fake));
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.strictEqual(enableStub.callCount, 1);
                assert.ok(enableStub.calledAfter(
                    addProbeStub.lastCall.spy || addProbeStub));
            });

        it('attaches nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
