'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var savedCache;

    function freshLoad(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = origLoad;
        }
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('addProbe on the fallback returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('nextId returns increasing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWithExactly('restify'));
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            var names = mockProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
                // remaining args are probe argument types
                assert.ok(mockProvider.addProbe.args[i].length > 1);
            });
        });

        it('calls addProbe with the provider as this', function () {
            assert.ok(mockProvider.addProbe.alwaysCalledOn(mockProvider));
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(mockProvider.enable.calledOnce);
                assert.ok(mockProvider.enable.calledAfter(
                    mockProvider.addProbe.lastCall.proxy ||
                    mockProvider.addProbe));
            });

        it('attaches nextId', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
