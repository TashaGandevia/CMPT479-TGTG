'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return {
                    args: Array.prototype.slice.call(arguments),
                    fire: sinon.spy()
                };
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

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );
            calls.forEach(function (args) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(result._rstfy_probes[name]);
                assert.deepStrictEqual(
                    result._rstfy_probes[name].args,
                    args
                );
            });
        });

        it('enables the provider once', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('adds a nextId function that returns increasing ids', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function throwing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = loadFresh(throwing);

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var result = loadFresh(throwing);
                var probe = result.addProbe('x');
                assert.strictEqual(typeof probe, 'object');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });

        it('still populates _rstfy_probes with probes', function () {
            var result = loadFresh(throwing);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var result = loadFresh(throwing);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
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
