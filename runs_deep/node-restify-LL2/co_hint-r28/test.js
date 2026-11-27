var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeDtrace) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace instanceof Error) {
                throw fakeDtrace;
            }
            return fakeDtrace;
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('returns a fallback no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns increasing ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var fakeDtrace;
        var result;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: function () {} };
                }),
                enable: sinon.spy()
            };
            fakeDtrace = {
                createDTraceProvider: sinon.stub().returns(fakeProvider)
            };
            result = loadFresh(fakeDtrace);
        });

        it('creates the provider named restify', function () {
            assert.ok(fakeDtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fakeDtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fakeProvider);
        });

        it('adds each probe and stores it', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = fakeProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    result._rstfy_probes[n],
                    fakeProvider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('does not re-create the provider on second require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.ok(fakeDtrace.createDTraceProvider.calledOnce);
        });
    });
});
