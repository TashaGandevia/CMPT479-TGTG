'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var sandbox;
    var originalLoad;

    beforeEach(function () {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        sandbox.restore();
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtrace(fakeDtrace) {
        sandbox.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fakeDtrace instanceof Error) {
                    throw fakeDtrace;
                }
                return fakeDtrace;
            }
            return originalLoad.apply(Module, arguments);
        });
        var result = require(DTRACE_PATH);
        Module._load.restore();
        return result;
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    describe('with dtrace-provider available', function () {
        it('creates provider named restify and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadWithDtrace(fake);

            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe with its name as first arg', function () {
            var fake = makeFakeDtrace();
            var result = loadWithDtrace(fake);

            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (a) {
                return a[0];
            });
            assert.ok(names.indexOf('route-start') !== -1);
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            calls.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probe objects returned by addProbe', function () {
            var fake = makeFakeDtrace();
            var result = loadWithDtrace(fake);

            fake.provider.addProbe.args.forEach(function (a, i) {
                var ret = fake.provider.addProbe.returnValues[i];
                assert.strictEqual(result._rstfy_probes[a[0]], ret);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeDtrace();
            loadWithDtrace(fake);

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function returning increasing ints', function () {
            var result = loadWithDtrace(makeFakeDtrace());

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var fake = makeFakeDtrace();
            var first = loadWithDtrace(fake);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(fake.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var result = loadWithDtrace(new Error('not found'));

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns a probe with fire', function () {
            var result = loadWithDtrace(new Error('not found'));
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadWithDtrace(new Error('not found'));
            var keys = Object.keys(result._rstfy_probes);

            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            var result = loadWithDtrace(new Error('not found'));
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var result = loadWithDtrace({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
