'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var stub;

    function mockDtrace(impl) {
        stub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (stub) {
            stub.restore();
            stub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            mockDtrace(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates the provider named restify and returns it', function () {
            var provider = freshRequire();
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe with its name as first argument', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            var calledNames = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames.slice().sort(), names.slice().sort());
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1, 'probe should have argument types');
            });
        });

        it('stores the probe objects returned by addProbe', function () {
            var provider = freshRequire();
            Object.keys(provider._rstfy_probes).forEach(function (name, i) {
                var ret = fakeProvider.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[name], ret);
            });
        });

        it('enables the provider exactly once', function () {
            freshRequire();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            var first = freshRequire();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            var provider = freshRequire();
            var probe = provider.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('adds a working nextId', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('keeps ids independent between fresh module loads', function () {
            var a = freshRequire();
            a.nextId();
            a.nextId();
            var b = freshRequire();
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
