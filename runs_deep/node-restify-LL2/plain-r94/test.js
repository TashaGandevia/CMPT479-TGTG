'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var sandbox;
    var originalLoad;

    beforeEach(function () {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
        originalLoad = Module._load;
        clearCache();
    });

    afterEach(function () {
        sandbox.restore();
        clearCache();
    });

    function loadWith(dtraceBehavior) {
        sandbox.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        var result = require('../lib/dtrace.js');
        Module._load.restore();
        return result;
    }

    function makeFakeDtrace() {
        var fake = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return fake;
            })
        };
        return { provider: fake, module: mod };
    }

    describe('when dtrace-provider is unavailable', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('exports a no-op provider with the expected API', function () {
            var p = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof p[m], 'function', m);
            });
        });

        it('addProbe on the fallback returns an object with fire', function () {
            var p = loadFallback();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers all probes into _rstfy_probes', function () {
            var p = loadFallback();
            assert.ok(p._rstfy_probes);
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var p = loadFallback();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var f = makeFakeDtrace();
            var p = loadWith(function () {
                return f.module;
            });
            assert.strictEqual(f.module.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                f.module.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(p, f.provider);
        });

        it('adds each probe and stores the result', function () {
            var f = makeFakeDtrace();
            var p = loadWith(function () {
                return f.module;
            });
            var calls = f.provider.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(p._rstfy_probes).length,
                calls.length);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                var probe = p._rstfy_probes[args[0]];
                assert.ok(probe);
                assert.strictEqual(probe.name, args[0]);
                // remaining args are probe argument type strings
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var f = makeFakeDtrace();
                loadWith(function () {
                    return f.module;
                });
                assert.strictEqual(f.provider.enable.callCount, 1);
                assert.ok(f.provider.enable.calledAfter(
                    f.provider.addProbe.lastCall));
            });

        it('attaches a working nextId', function () {
            var f = makeFakeDtrace();
            var p = loadWith(function () {
                return f.module;
            });
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadWith(function () {
                throw new Error('nope');
            });
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });
    });
});
