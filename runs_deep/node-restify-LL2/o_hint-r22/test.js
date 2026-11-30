'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var savedCacheEntry;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    function loadWith(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler(request);
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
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

    it('creates a provider named "restify" using dtrace-provider', function () {
        var fake = makeFakeDtrace();
        var result = loadWith(function () {
            return fake.dtrace;
        });

        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        assert.strictEqual(
            fake.dtrace.createDTraceProvider.firstCall.args[0],
            'restify'
        );
        assert.strictEqual(result, fake.provider);
    });

    it('registers every probe, stores it, and enables the provider once',
    function () {
        var fake = makeFakeDtrace();
        var result = loadWith(function () {
            return fake.dtrace;
        });

        var calls = fake.provider.addProbe.getCalls();
        assert.ok(calls.length > 0, 'expected at least one probe');
        assert.strictEqual(fake.provider.enable.callCount, 1);

        assert.deepStrictEqual(
            Object.keys(result._rstfy_probes).sort(),
            calls.map(function (c) {
                return c.args[0];
            }).sort()
        );

        calls.forEach(function (c) {
            assert.strictEqual(typeof c.args[0], 'string');
            assert.strictEqual(c.thisValue, fake.provider);
            assert.strictEqual(
                result._rstfy_probes[c.args[0]],
                c.returnValue
            );
        });
    });

    it('enables the provider after all probes are added', function () {
        var fake = makeFakeDtrace();
        loadWith(function () {
            return fake.dtrace;
        });
        var lastAdd = fake.provider.addProbe.lastCall;
        assert.ok(fake.provider.enable.calledAfter(lastAdd));
    });

    it('adds a nextId function that returns increasing integers', function () {
        var fake = makeFakeDtrace();
        var result = loadWith(function () {
            return fake.dtrace;
        });

        assert.strictEqual(typeof result.nextId, 'function');
        var a = result.nextId();
        var b = result.nextId();
        var c = result.nextId();
        assert.strictEqual(a, 1);
        assert.strictEqual(b, a + 1);
        assert.strictEqual(c, b + 1);
    });

    it('falls back to a no-op provider if dtrace-provider is unavailable',
    function () {
        var result = loadWith(function () {
            throw new Error('Cannot find module dtrace-provider');
        });

        assert.ok(result);
        ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
            .forEach(function (fn) {
                assert.strictEqual(typeof result[fn], 'function', fn);
            });

        assert.ok(Object.keys(result._rstfy_probes).length > 0);
        Object.keys(result._rstfy_probes).forEach(function (k) {
            var probe = result._rstfy_probes[k];
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        assert.doesNotThrow(function () {
            result.fire();
            result.enable();
            result.disable();
            result.removeProbe();
        });
        assert.strictEqual(result.nextId(), 1);
        assert.strictEqual(result.nextId(), 2);
    });

    it('falls back if createDTraceProvider throws', function () {
        var result = loadWith(function () {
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

    it('returns the same provider singleton on repeated require', function () {
        var fake = makeFakeDtrace();
        var first = loadWith(function () {
            return fake.dtrace;
        });
        var second = require('../lib/dtrace.js');

        assert.strictEqual(first, second);
        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        assert.strictEqual(fake.provider.enable.callCount, 1);
    });
});
