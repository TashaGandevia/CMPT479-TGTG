'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

describe('lib/dtrace.js exportStaticProvider', function () {
    var modulePath = require.resolve('../lib/dtrace.js');
    var originalLoad = Module._load;
    var savedCache;

    function loadFresh() {
        delete require.cache[modulePath];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        savedCache = require.cache[modulePath];
        delete require.cache[modulePath];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[modulePath];
        if (savedCache) {
            require.cache[modulePath] = savedCache;
        }
    });

    function stubDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = loadFresh();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            var probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var a = loadFresh();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });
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
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the "restify" provider and returns it', function () {
            var provider = loadFresh();
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWithExactly('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name first and enables once',
            function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(provider._rstfy_probes[name],
                    call.returnValue);
                assert.ok(call.args.length > 1);
            });
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('adds nextId to the provider', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate provider on second require', function () {
            loadFresh();
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
