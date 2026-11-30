'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    function stubDtraceProvider(impl) {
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

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.ok(provider);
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

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('exposes nextId producing sequential ids starting at 1',
            function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            created = [];
            fake = {
                addProbe: sinon.spy(function (name) {
                    var probe = { name: name, fire: function () {} };
                    created.push(probe);
                    return probe;
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                fire: sinon.spy()
            };
            fake.createDTraceProvider = sinon.spy(function () {
                return fake;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });
            provider = freshRequire();
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with name first followed by arg types',
            function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes keyed by name in _rstfy_probes',
            function () {
            var probes = provider._rstfy_probes;
            assert.strictEqual(Object.keys(probes).length, created.length);
            created.forEach(function (p) {
                assert.strictEqual(probes[p.name], p);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('returns the same instance when required again (cached)',
            function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
