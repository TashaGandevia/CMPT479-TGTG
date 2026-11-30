'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var provider = freshRequire();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers every probe in _rstfy_probes', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing integers', function () {
            var provider = freshRequire();
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            var p1 = freshRequire();
            var p2 = require(DTRACE_PATH);
            assert.strictEqual(p1, p2);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {},
                removeProbe: function () {},
                disable: function () {}
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            var provider = freshRequire();
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name first and stores it', function () {
            var provider = freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('attaches a nextId function', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
