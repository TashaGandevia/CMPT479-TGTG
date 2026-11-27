'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load', function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    describe('with dtrace-provider available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fake;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            provider = freshLoad();
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers probes and stores them in _rstfy_probes', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
            fake.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                for (var j = 1; j < args.length; j++) {
                    assert.strictEqual(typeof args[j], 'string');
                }
                assert.strictEqual(
                    provider._rstfy_probes[args[0]],
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshLoad();
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probe objects', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = freshLoad();
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });
});
