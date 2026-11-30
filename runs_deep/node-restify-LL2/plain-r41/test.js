'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function loadDtrace(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(Module, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

function makeFakeProvider() {
    var provider = {
        addProbe: sinon.spy(function addProbe() {
            return { fire: sinon.spy() };
        }),
        enable: sinon.spy()
    };
    var lib = {
        createDTraceProvider: sinon.spy(function create() {
            return provider;
        })
    };
    return { provider: provider, lib: lib };
}

describe('exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates the provider named restify and returns it', function () {
            var fake = makeFakeProvider();
            var result = loadDtrace(function () {
                return fake.lib;
            });
            assert.strictEqual(result, fake.provider);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('adds each probe with its name first and stores them', function () {
            var fake = makeFakeProvider();
            var result = loadDtrace(function () {
                return fake.lib;
            });
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);
            fake.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(args[0], names[i]);
                assert.ok(args.length > 1);
                assert.strictEqual(typeof args[1], 'string');
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeProvider();
            loadDtrace(function () {
                return fake.lib;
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
            var result = loadDtrace(function () {
                return fake.lib;
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.ok(a > 0);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var result = loadDtrace(failing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadDtrace(failing);
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadDtrace(failing);
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var result = loadDtrace(failing);
            var a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });
    });

    describe('when the createDTraceProvider call throws', function () {
        it('falls back to the no-op provider', function () {
            var result = loadDtrace(function () {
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

    describe('module caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            var origLoad = Module._load;
            delete require.cache[DTRACE_PATH];
            var stub = sinon.stub(Module, '_load').callsFake(
                function load(request) {
                    if (request === 'dtrace-provider') {
                        return fake.lib;
                    }
                    return origLoad.apply(Module, arguments);
                }
            );
            var first, second;
            try {
                first = require(DTRACE_PATH);
                second = require(DTRACE_PATH);
            } finally {
                stub.restore();
            }
            assert.strictEqual(first, second);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
