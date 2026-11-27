'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(fakeDtrace) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeDtrace === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtrace;
            }
            return originalLoad.apply(this, arguments);
        });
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
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var fake = {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return fake;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFake();
            var provider = loadFresh(fake);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe and records it in _rstfy_probes', function () {
            var fake = makeFake();
            var provider = loadFresh(fake);
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                calls.length);
            calls.forEach(function (c) {
                var name = c.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    c.returnValue);
                assert.strictEqual(c.returnValue.name, name);
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider after adding probes', function () {
            var fake = makeFake();
            loadFresh(fake);
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = loadFresh(makeFake());
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var p1 = loadFresh(fake);
            var p2 = require(DTRACE_PATH);
            assert.strictEqual(p1, p2);
            assert.ok(fake.createDTraceProvider.calledOnce);
        });
    });

    describe('without dtrace-provider', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadFresh(null);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh(null);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes with fire functions', function () {
            var provider = loadFresh(null);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var provider = loadFresh(null);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var fake = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            var provider = loadFresh(fake);
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
