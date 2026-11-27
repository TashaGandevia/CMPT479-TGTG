'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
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

    describe('with a working dtrace-provider', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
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

        it('registers every probe and stores them in _rstfy_probes', function () {
            var provider = freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = fakeProvider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
                assert.ok(provider._rstfy_probes[n]);
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('passes probe argument types after the probe name', function () {
            freshRequire();
            fakeProvider.addProbe.getCalls().forEach(function (c) {
                assert.ok(c.args.length > 1);
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider once, after probes are added', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var p1 = freshRequire();
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshRequire();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var provider = freshRequire();
                var probe = provider.addProbe('x', 'int');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });

        it('populates _rstfy_probes with fire-able probes', function () {
            var provider = freshRequire();
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
                provider._rstfy_probes[k].fire(function () {});
            });
        });

        it('still provides nextId', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
