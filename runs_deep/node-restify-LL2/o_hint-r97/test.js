var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var modulePath = require.resolve('../lib/dtrace.js');
    var origLoad = Module._load;
    var loadStub;

    function freshRequire() {
        delete require.cache[modulePath];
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
        delete require.cache[modulePath];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with the expected API', function () {
            var provider = freshRequire();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var provider = freshRequire();
            var probes = provider._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {});
                });
            });
        });

        it('nextId returns incrementing integers starting at 1', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mockProvider;
        var createSpy;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return mockProvider;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = freshRequire();
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mockProvider);
        });

        it('adds every probe with its name first, then enables once',
            function () {
            var provider = freshRequire();
            var probes = provider._rstfy_probes;
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mockProvider.addProbe.callCount, names.length);
            mockProvider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(args[0], names[i]);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            names.forEach(function (n, i) {
                assert.strictEqual(probes[n],
                    mockProvider.addProbe.returnValues[i]);
            });
            assert.strictEqual(mockProvider.enable.callCount, 1);
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe.lastCall));
        });

        it('attaches nextId to the provider', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('is a singleton across repeated requires (cached)', function () {
            var first = freshRequire();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(mockProvider.enable.callCount, 1);
        });
    });
});
