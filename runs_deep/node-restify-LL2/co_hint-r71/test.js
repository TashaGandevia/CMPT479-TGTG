'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];

    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            if (dtraceBehavior instanceof Error) {
                throw dtraceBehavior;
            }
            return dtraceBehavior;
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeDtrace() {
    var provider = {
        addProbe: sinon.spy(function (name) {
            return {
                probeName: name,
                fire: sinon.spy()
            };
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
    return {dtrace: dtrace, provider: provider};
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake.dtrace);

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe, passing the name as first arg', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake.dtrace);

            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
            });

            var names = calls.map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probes returned by addProbe', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake.dtrace);

            Object.keys(result._rstfy_probes).forEach(function (name) {
                var probe = result._rstfy_probes[name];
                assert.strictEqual(probe.probeName, name);
                assert.strictEqual(typeof probe.fire, 'function');
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeDtrace();
            loadFresh(fake.dtrace);

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(new Error('Cannot find module'));

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var result = loadFresh(new Error('nope'));
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFresh(new Error('nope'));
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof result._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('also falls back if createDTraceProvider throws', function () {
            var result = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('returns strictly increasing integers by 1', function () {
            var result = loadFresh(new Error('nope'));
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();

            assert.strictEqual(typeof a, 'number');
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('starts from 1 on a freshly loaded module', function () {
            var result = loadFresh(new Error('nope'));
            assert.strictEqual(result.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(new Error('nope'));
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-create the provider on second require', function () {
            var fake = makeFakeDtrace();
            loadFresh(fake.dtrace);
            require(DTRACE_PATH);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
