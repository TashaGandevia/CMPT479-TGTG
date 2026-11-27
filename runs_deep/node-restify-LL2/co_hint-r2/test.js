'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(fakeProvider) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeProvider === null) {
                throw new Error('Cannot find module dtrace-provider');
            }
            return fakeProvider;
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

    describe('with dtrace-provider available', function () {
        var fakeProvider;
        var created;
        var provider;

        beforeEach(function () {
            created = {
                addProbe: sinon.spy(function (name) {
                    return { fire: function () {}, probeName: name };
                }),
                enable: sinon.spy()
            };
            fakeProvider = {
                createDTraceProvider: sinon.spy(function () {
                    return created;
                })
            };
            provider = freshLoad(fakeProvider);
        });

        it('creates a provider named restify and returns it', function () {
            assert.ok(fakeProvider.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fakeProvider.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, created);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            assert.ok(created.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                created.addProbe.callCount
            );
            created.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    call.returnValue);
                assert.strictEqual(call.thisValue, created);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(created.enable.calledOnce);
            assert.ok(
                created.enable.calledAfter(
                    created.addProbe.lastCall.args ?
                        created.addProbe : created.addProbe
                )
            );
        });

        it('adds a nextId function producing increasing ids from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same object on subsequent requires', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(fakeProvider.createDTraceProvider.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(null);
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('addProbe in fallback returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('each fresh load gets a fresh id counter and provider', function () {
            provider.nextId();
            provider.nextId();
            var second = freshLoad(null);
            assert.notStrictEqual(second, provider);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
