'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadWith(providerBehavior) {
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior();
        }
        return origLoad.apply(Module, arguments);
    });

    delete require.cache[DTRACE_PATH];
    try {
        return require('../lib/dtrace.js');
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

function makeFakeDtrace() {
    var provider = {
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        fire: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var result;

        beforeEach(function () {
            fake = makeFakeDtrace();
            result = loadWith(function () {
                return fake.dtrace;
            });
        });

        it('creates the provider named restify and exports it', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var probes = result._rstfy_probes;
            var names = Object.keys(probes);

            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probe returned by addProbe', function () {
            var probes = result._rstfy_probes;
            Object.keys(probes).forEach(function (name) {
                assert.strictEqual(typeof probes[name].fire, 'function');
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on subsequent require', function () {
            // module is cached after the first require; re-require via cache
            var again = loadWith(function () {
                return makeFakeDtrace().dtrace;
            });
            // A fresh load creates a new provider (cache was cleared)
            assert.notStrictEqual(again, result);

            // But within a single load, require returns the same object
            var fake2 = makeFakeDtrace();
            var origLoad = Module._load;
            var stub = sinon.stub(Module, '_load').callsFake(function (req) {
                if (req === 'dtrace-provider') {
                    return fake2.dtrace;
                }
                return origLoad.apply(Module, arguments);
            });
            try {
                delete require.cache[DTRACE_PATH];
                var first = require('../lib/dtrace.js');
                var second = require('../lib/dtrace.js');
                assert.strictEqual(first, second);
                assert.strictEqual(fake2.dtrace.createDTraceProvider.callCount, 1);
                assert.strictEqual(fake2.provider.enable.callCount, 1);
            } finally {
                stub.restore();
            }
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.disable();
                result.removeProbe();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes using the fallback provider', function () {
            var probes = result._rstfy_probes;
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to a no-op provider', function () {
            var result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });
});
