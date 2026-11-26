'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadWith(behaviour) {
        // behaviour(request) is called when 'dtrace-provider' is requested
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
            }
            return originalLoad.apply(Module, arguments);
        });
        clearCache();
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        Module._load = originalLoad;
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadWith(function () {
                return fake.dtrace;
            });

            assert.strictEqual(result, fake.provider);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('registers all probes and enables the provider once', function () {
            var fake = makeFakeDtrace();
            var result = loadWith(function () {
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

            names.forEach(function (n) {
                assert.strictEqual(result._rstfy_probes[n].name, n);
            });
        });

        it('enables after all probes have been added', function () {
            var fake = makeFakeDtrace();
            loadWith(function () {
                return fake.dtrace;
            });
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('passes probe argument types after the name', function () {
            var fake = makeFakeDtrace();
            loadWith(function () {
                return fake.dtrace;
            });
            fake.provider.addProbe.args.forEach(function (a) {
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var fake = makeFakeDtrace();
            var result = loadWith(function () {
                return fake.dtrace;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadWith(function () {
                return fake.dtrace;
            });
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        });

        it('starts fresh after the module cache is cleared', function () {
            var fake = makeFakeDtrace();
            var first = loadWith(function () {
                return fake.dtrace;
            });
            first.nextId();
            first.nextId();

            clearCache();
            var second = require(DTRACE_PATH);
            assert.strictEqual(second.nextId(), 1);
        });
    });

    describe('with dtrace-provider unavailable', function () {
        function checkFallback(result) {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);

            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);

            assert.ok(Object.keys(result._rstfy_probes).length > 0);
            Object.keys(result._rstfy_probes).forEach(function (k) {
                assert.strictEqual(
                    typeof result._rstfy_probes[k].fire,
                    'function'
                );
            });

            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        }

        it('falls back to a no-op provider when require throws', function () {
            var result = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            checkFallback(result);
        });

        it('falls back when createDTraceProvider throws', function () {
            var result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            checkFallback(result);
        });
    });
});
