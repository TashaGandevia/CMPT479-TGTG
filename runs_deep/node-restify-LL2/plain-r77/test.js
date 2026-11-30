'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(fakeProvider) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeProvider) {
                    return fakeProvider;
                }
                throw new Error('Cannot find module dtrace-provider');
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

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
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
            var provider = loadFresh(null);

            assert.ok(provider);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers all probes with fire functions', function () {
            var provider = loadFresh(null);
            var probes = provider._rstfy_probes;

            assert.ok(probes);
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (name) {
                    assert.ok(probes[name], 'missing probe ' + name);
                    assert.strictEqual(typeof probes[name].fire, 'function');
                    assert.doesNotThrow(function () {
                        probes[name].fire();
                    });
                });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh(null);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and enables it once', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(fake);

            assert.strictEqual(provider, fake.provider);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('adds each probe with name first and stores the result', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(fake);
            var probes = provider._rstfy_probes;
            var names = Object.keys(probes);

            assert.ok(names.length >= 4);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(call.args.length > 1, 'probe has arg types');
                assert.strictEqual(probes[name], call.returnValue);
            });
        });

        it('enables after probes are added', function () {
            var fake = makeFakeDtrace();
            loadFresh(fake);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var provider = loadFresh(null);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(null);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
