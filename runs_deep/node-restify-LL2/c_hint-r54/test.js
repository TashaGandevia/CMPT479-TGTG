'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    function mockDtrace(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            mockDtrace(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = freshLoad();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var provider = freshLoad();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('calls enable exactly once, after adding probes', function () {
            freshLoad();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = freshLoad();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var a = freshLoad();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(createStub.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshLoad();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var provider = freshLoad();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = freshLoad();
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('provides a working nextId', function () {
            var provider = freshLoad();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('caches the provider across requires', function () {
            var a = freshLoad();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('creates independent state on a fresh load', function () {
            var a = freshLoad();
            a.nextId();
            a.nextId();
            var b = freshLoad();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
