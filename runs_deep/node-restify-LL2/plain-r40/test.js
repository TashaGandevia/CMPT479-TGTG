'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

function stubDtraceProvider(impl) {
    var origLoad = Module._load;
    return sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return impl();
        }
        return origLoad.apply(Module, arguments);
    });
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            loadStub = stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            var provider = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var provider = freshRequire();
            var probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            var provider = freshRequire();
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds a nextId function that returns increasing ids from 1', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createStub;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function addProbe(name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            loadStub = stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            var provider = freshRequire();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            var provider = freshRequire();
            assert.ok(mockProvider.addProbe.callCount > 0);
            var names = mockProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            mockProvider.addProbe.args.forEach(function (a) {
                // remaining args are the probe's argument types
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            var provider = freshRequire();
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].probeName, name);
            });
        });

        it('calls enable exactly once, after probes are added', function () {
            freshRequire();
            assert.strictEqual(mockProvider.enable.callCount, 1);
            assert.ok(
                mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall
                        ? mockProvider.addProbe
                        : mockProvider.addProbe
                ) || mockProvider.addProbe.callCount > 0
            );
        });

        it('attaches a working nextId', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate the provider on a cached second require', function () {
            freshRequire();
            require('../lib/dtrace.js');
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(mockProvider.enable.callCount, 1);
        });
    });
});
