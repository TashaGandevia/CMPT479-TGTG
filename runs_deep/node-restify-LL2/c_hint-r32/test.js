'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(mockBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return mockBehavior();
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

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        if (Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('nextId returns increasing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createStub;
        var probes;

        beforeEach(function () {
            probes = [];
            mock = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                })
            };
            createStub = sinon.stub().returns(mock);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mock.addProbe.callCount > 0);
            var names = mock.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
        });

        it('stores the returned probes by name', function () {
            mock.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(provider._rstfy_probes[a[0]], probes[i]);
            });
        });

        it('calls enable exactly once', function () {
            assert.ok(mock.enable.calledOnce);
        });

        it('adds nextId which increments', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            delete require.cache[DTRACE_PATH];
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            var id = a.nextId();
            assert.strictEqual(b.nextId(), id + 1);
        });
    });
});
