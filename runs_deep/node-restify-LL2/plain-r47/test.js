'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(providerBehavior) {
    var originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];

    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior();
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require('../lib/dtrace.js');
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeProvider() {
    var provider = {
        fire: sinon.spy(),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        addProbe: sinon.spy(function () {
            return { fire: sinon.spy() };
        })
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { provider: provider, dtrace: dtrace };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFakeProvider();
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

        it('registers every probe, enables the provider once', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });

            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = load();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = load();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = load();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            var result = load();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated requires', function () {
            var first = loadFresh(function () {
                throw new Error('missing');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });
    });
});
