'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;

    function loadFresh(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceImpl instanceof Error) {
                    throw dtraceImpl;
                }
                return dtraceImpl;
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake);

            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.strictEqual(fake.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake);

            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });

            var names = calls.map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
        });

        it('stores the probes returned by addProbe', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake);

            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
                assert.strictEqual(typeof result._rstfy_probes[name].fire,
                    'function');
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var fake = makeFakeDtrace();
            loadFresh(fake);

            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(new Error('not found'));

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var result = loadFresh(new Error('not found'));
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var result = loadFresh(new Error('not found'));
            var keys = Object.keys(result._rstfy_probes);

            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('also falls back if createDTraceProvider throws', function () {
            var result = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('is a function that returns increasing integers', function () {
            var result = loadFresh(new Error('not found'));

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('is also attached to a real/fake dtrace provider', function () {
            var fake = makeFakeDtrace();
            var result = loadFresh(fake);
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(fake);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('creates a new provider after the cache is cleared', function () {
            var a = loadFresh(new Error('x'));
            var b = loadFresh(new Error('x'));
            assert.notStrictEqual(a, b);
        });
    });
});
