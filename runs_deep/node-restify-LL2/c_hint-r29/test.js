'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

function stubDtraceProvider(impl) {
    return sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return impl();
        }
        return originalLoad.apply(this, arguments);
    });
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var stub;

    afterEach(function () {
        if (stub) {
            stub.restore();
            stub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            stub = stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates the provider named restify', function () {
            var provider = loadFresh();
            assert.strictEqual(provider, fakeProvider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var provider = loadFresh();
            var names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.ok(names.length > 0);
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    provider._rstfy_probes[n],
                    fakeProvider.addProbe.returnValues[i]
                );
            });
        });

        it('passes probe argument types after the name', function () {
            loadFresh();
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1);
            });
        });

        it('enables the provider once, after adding probes', function () {
            loadFresh();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            var provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(createSpy.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stub = stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = loadFresh();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var provider = loadFresh();
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides nextId that increments from 1', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on a second require', function () {
            var first = loadFresh();
            first.nextId();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
