'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire(fakeDtrace) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(
            function (request) {
                if (request === 'dtrace-provider') {
                    if (fakeDtrace) {
                        return fakeDtrace;
                    }
                    throw new Error('Cannot find module dtrace-provider');
                }
                return originalLoad.apply(this, arguments);
            }
        );
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFake() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var p = freshRequire(null);
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = freshRequire(null);
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            var p = freshRequire(null);
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('exposes nextId returning incrementing ints from 1', function () {
            var p = freshRequire(null);
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFake();
            var p = freshRequire(fake);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(p, fake.provider);
        });

        it('adds each probe with name first, then arg types', function () {
            var fake = makeFake();
            var p = freshRequire(fake);
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
        });

        it('stores the probes returned by addProbe by name', function () {
            var fake = makeFake();
            var p = freshRequire(fake);
            Object.keys(p._rstfy_probes).forEach(function (name) {
                assert.strictEqual(p._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var fake = makeFake();
                freshRequire(fake);
                assert.ok(fake.provider.enable.calledOnce);
                assert.ok(fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall));
            });

        it('adds nextId to the provider', function () {
            var fake = makeFake();
            var p = freshRequire(fake);
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('static caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = freshRequire(null);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });
    });
});
