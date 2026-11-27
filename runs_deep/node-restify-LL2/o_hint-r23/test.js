'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = {fire: sinon.spy()};
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return {dtrace: dtrace, provider: provider, probes: probes};
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds every probe with its name first and enables once', function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(fake.provider.enable.callCount, 1);

            var names = fake.provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );

            // each stored probe is what addProbe returned
            fake.provider.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(result._rstfy_probes[a[0]], fake.probes[i]);
            });
        });

        it('calls enable after all probes are added', function () {
            var fake = makeFakeProvider();
            loadWithDtraceProvider(function () {
                return fake.dtrace;
            });
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds nextId function to the provider', function () {
            var fake = makeFakeProvider();
            var result = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider', function () {
            var result = loadFallback();
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var result = loadFallback();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
                result._rstfy_probes[k].fire(function () {
                    return [];
                });
            });
        });

        it('has nextId returning strictly increasing integers', function () {
            var result = loadFallback();
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            var first = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
