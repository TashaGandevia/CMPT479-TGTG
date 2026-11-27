'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh() {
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

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = loadFresh();
        });

        it('exports a fallback no-op provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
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
                    var p = { fire: function () {} };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = loadFresh();
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name first, then argument types',
            function () {
                assert.ok(fakeProvider.addProbe.callCount > 0);
                fakeProvider.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
            });

        it('stores returned probes by name in _rstfy_probes', function () {
            var names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], probeObjs[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall.args ?
                        fakeProvider.addProbe : fakeProvider.addProbe));
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('missing');
            });
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });
    });
});
