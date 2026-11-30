'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeDtrace() {
    var provider = {
        addedProbes: [],
        returned: {},
        addProbe: sinon.spy(function () {
            var args = Array.prototype.slice.call(arguments);
            var probe = {name: args[0], fire: sinon.spy()};
            provider.returned[args[0]] = probe;
            provider.addedProbes.push(args);
            return probe;
        }),
        enable: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return {dtrace: dtrace, provider: provider};
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        var fake, result;

        beforeEach(function () {
            fake = makeFakeDtrace();
            result = loadFresh(function () {
                return fake.dtrace;
            });
        });

        it('creates the provider named "restify" and returns it', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe with its name as first argument', function () {
            assert.ok(fake.provider.addedProbes.length > 0);
            fake.provider.addedProbes.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the created probes in _rstfy_probes', function () {
            var names = fake.provider.addedProbes.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n],
                    fake.provider.returned[n]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        var result;

        beforeEach(function () {
            result = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.disable();
                result.removeProbe();
            });
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[k].fire();
                });
            });
        });

        it('provides nextId that increments', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), result);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });
});
