'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

function makeMockProvider() {
    var provider = {
        addProbe: sinon.spy(function (name) {
            return { name: name, fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        fire: sinon.spy()
    };
    return provider;
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var provider;
        var mock;
        var createSpy;

        beforeEach(function () {
            mock = makeMockProvider();
            createSpy = sinon.spy(function () {
                return mock;
            });
            provider = freshRequire(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds all probes and records them in _rstfy_probes', function () {
            assert.ok(mock.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, mock.addProbe.callCount);
            mock.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(provider._rstfy_probes[name]);
                assert.strictEqual(provider._rstfy_probes[name].name, name);
                assert.strictEqual(call.thisValue, mock);
                // remaining args are probe argument types
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(
                mock.enable.calledAfter(
                    mock.addProbe.lastCall.args ? mock.addProbe : mock.addProbe
                )
            );
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes with no-op probe objects', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var mock = makeMockProvider();
            var createSpy = sinon.spy(function () {
                return mock;
            });
            delete require.cache[DTRACE_PATH];
            var origLoad = Module._load;
            var stub = sinon.stub(Module, '_load').callsFake(function (req) {
                if (req === 'dtrace-provider') {
                    return { createDTraceProvider: createSpy };
                }
                return origLoad.apply(this, arguments);
            });
            try {
                var first = require(DTRACE_PATH);
                var second = require(DTRACE_PATH);
                assert.strictEqual(first, second);
                assert.strictEqual(createSpy.callCount, 1);
                assert.strictEqual(mock.enable.callCount, 1);
            } finally {
                stub.restore();
            }
        });
    });
});
