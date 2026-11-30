'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeDtrace) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace === null) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return fakeDtrace;
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require('../lib/dtrace.js');
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a fallback no-op provider', function () {
            var provider = loadFresh(null);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes in _rstfy_probes with fire functions', function () {
            var provider = loadFresh(null);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                // should not throw
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh(null);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeFake() {
            var fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            return {
                provider: fakeProvider,
                module: {
                    createDTraceProvider:
                        sinon.spy(function () { return fakeProvider; })
                }
            };
        }

        it('creates a provider named restify and returns it', function () {
            var fake = makeFake();
            var provider = loadFresh(fake.module);
            assert.strictEqual(provider, fake.provider);
            assert.ok(fake.module.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.module.createDTraceProvider.firstCall.args[0], 'restify');
        });

        it('adds every probe with its name as first argument', function () {
            var fake = makeFake();
            var provider = loadFresh(fake.module);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);
            fake.provider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name].name, name);
                assert.ok(call.args.length > 1);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var fake = makeFake();
                loadFresh(fake.module);
                assert.ok(fake.provider.enable.calledOnce);
                assert.ok(fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall));
            });
    });

    describe('nextId', function () {
        it('returns incrementing integers', function () {
            var provider = loadFresh(null);
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(null);
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('does not re-register probes on repeated require', function () {
            var fake = {
                provider: {
                    addProbe: sinon.spy(function () { return { fire: function () {} }; }),
                    enable: sinon.spy()
                }
            };
            var mod = {
                createDTraceProvider: sinon.spy(function () {
                    return fake.provider;
                })
            };
            loadFresh(mod);
            var count = fake.provider.addProbe.callCount;
            require('../lib/dtrace.js');
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.ok(mod.createDTraceProvider.calledOnce);
        });
    });
});
