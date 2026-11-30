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
    var originalLoad = Module._load;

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
        var createSpy;
        var probeObjs;

        beforeEach(function () {
            probeObjs = {};
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    var p = { fire: sinon.spy(), name: name };
                    probeObjs[name] = p;
                    return p;
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            var provider = freshLoad();
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            var provider = freshLoad();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fakeProvider.addProbe.callCount
            );
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(provider._rstfy_probes[args[0]],
                    probeObjs[args[0]]);
                // remaining args are probe argument type descriptors
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after probes are added', function () {
            freshLoad();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('adds a nextId function', function () {
            var provider = freshLoad();
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshLoad();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
                .forEach(function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = freshLoad();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var provider = freshLoad();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                provider._rstfy_probes[n].fire();
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            var provider = freshLoad();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('nextId counters are independent per fresh load', function () {
            var p1 = freshLoad();
            p1.nextId();
            p1.nextId();
            var p2 = freshLoad();
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            var first = freshLoad();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(first._rstfy_probes);
            assert.strictEqual(typeof first.nextId, 'function');
        });
    });
});
