'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(providerBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require('../lib/dtrace.js');
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createSpy;

        beforeEach(function () {
            mock = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                })
            };
            createSpy = sinon.spy(function () {
                return mock;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('registers every probe with its name as first argument', function () {
            assert.ok(mock.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, mock.addProbe.callCount);
            mock.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                                   args[0]);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(mock.enable.callCount, 1);
        });

        it('adds nextId that returns increasing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('populates _rstfy_probes with probes that have fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('adds nextId that increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            delete require.cache[DTRACE_PATH];
            var origLoad = Module._load;
            var stub = sinon.stub(Module, '_load').callsFake(function (req) {
                if (req === 'dtrace-provider') {
                    throw new Error('missing');
                }
                return origLoad.apply(this, arguments);
            });
            var a, b;
            try {
                a = require('../lib/dtrace.js');
                b = require('../lib/dtrace.js');
            } finally {
                stub.restore();
            }
            assert.strictEqual(a, b);
            var first = a.nextId();
            assert.strictEqual(b.nextId(), first + 1);
        });
    });
});
