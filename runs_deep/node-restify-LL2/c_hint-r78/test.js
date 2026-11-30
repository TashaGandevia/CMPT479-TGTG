var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;
    var savedCache;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    function stubDtrace(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback no-op provider', function () {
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

        it('fallback addProbe returns an object with fire', function () {
            var provider = freshRequire();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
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

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = freshRequire();
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('a fresh load restarts ids', function () {
            var first = freshRequire();
            first.nextId();
            first.nextId();
            var second = freshRequire();
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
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
            stubDtrace(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            var provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with name followed by its arg types', function () {
            freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var provider = freshRequire();
            var names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once after adding probes', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe));
        });

        it('adds nextId to the provider', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-initialize on cached require', function () {
            freshRequire();
            var addCount = fakeProvider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
            assert.strictEqual(fakeProvider.addProbe.callCount, addCount);
        });
    });
});
