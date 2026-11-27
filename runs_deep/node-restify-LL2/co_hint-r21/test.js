'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;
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

    describe('with a working dtrace-provider', function () {
        var fakeProvider;
        var createStub;
        var probeObjs;

        beforeEach(function () {
            probeObjs = {};
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    var p = { name: name, fire: function () {} };
                    probeObjs[name] = p;
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify and returns it', function () {
            var provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe, stores it and enables the provider', function () {
            var provider = freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.ok(fakeProvider.enable.calledOnce);

            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);

            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1, 'probe types are passed');
                assert.strictEqual(provider._rstfy_probes[args[0]],
                    probeObjs[args[0]]);
            });
            assert.ok(fakeProvider.addProbe.calledOn(fakeProvider));
        });

        it('enables after all probes are added', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds nextId which yields increasing ids starting at 1',
            function () {
                var provider = freshRequire();
                assert.strictEqual(typeof provider.nextId, 'function');
                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
                assert.strictEqual(provider.nextId(), 3);
            });

        it('is only initialised once per module load', function () {
            var first = freshRequire();
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('registers no-op probes in _rstfy_probes', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = freshRequire();
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId increments sequentially', function () {
            var provider = freshRequire();
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('returns the same provider on repeated require', function () {
            var first = freshRequire();
            assert.strictEqual(require(DTRACE_PATH), first);
        });
    });
});
