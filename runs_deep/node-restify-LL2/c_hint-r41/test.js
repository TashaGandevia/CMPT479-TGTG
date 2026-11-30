'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function stubDtraceProvider(impl) {
        var origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function loadFresh() {
        clearCache();
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        clearCache();
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = loadFresh();
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var provider;
        var probeObjs;

        beforeEach(function () {
            probeObjs = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    var probe = { fire: sinon.spy() };
                    probeObjs.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = loadFresh();
        });

        it('creates a provider named restify and returns it', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            var called = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(called.sort(), names.slice().sort());
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1);
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            names.forEach(function (n, i) {
                assert.ok(probeObjs.indexOf(provider._rstfy_probes[n]) !== -1);
            });
            assert.strictEqual(probeObjs.length, names.length);
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall.proxy ||
                fakeProvider.addProbe));
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when dtrace-provider.createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = loadFresh();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var a = loadFresh();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            var id1 = a.nextId();
            var id2 = b.nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
