'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

// Loads lib/dtrace.js fresh, with 'dtrace-provider' replaced by `impl`
// (a function returning the fake module, or throwing).
function loadWithDtraceProvider(impl) {
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return impl();
        }
        return origLoad.apply(this, arguments);
    });
    clearCache();
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeProvider() {
    var probes = [];
    var provider = {
        addProbe: sinon.spy(function addProbe() {
            var p = {name: arguments[0], fire: sinon.spy()};
            probes.push(p);
            return p;
        }),
        enable: sinon.spy(),
        fire: sinon.spy(),
        removeProbe: sinon.spy(),
        disable: sinon.spy(),
        _created: probes
    };
    return provider;
}

describe('lib/dtrace.js exportStaticProvider', function () {
    afterEach(function () {
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function create() {
                return fake;
            });
            provider = loadWithDtraceProvider(function () {
                return {createDTraceProvider: createSpy};
            });
        });

        it('creates a provider named "restify"', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('returns the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.ok(call.args.length > 1, 'probe types passed');
                assert.ok(names.indexOf(call.args[0]) !== -1);
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function returning increasing ids from 1',
            function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a no-op fallback provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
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

        it('registers probes in _rstfy_probes with fire functions',
            function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('adds nextId that increments', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider object on repeated require',
            function () {
            clearCache();
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(typeof a.nextId, 'function');
            assert.strictEqual(typeof a._rstfy_probes, 'object');
        });

        it('only creates the provider once per module load', function () {
            var fake = makeFakeProvider();
            var createSpy = sinon.spy(function () {
                return fake;
            });
            var p = loadWithDtraceProvider(function () {
                return {createDTraceProvider: createSpy};
            });
            var again = require(DTRACE_PATH);
            assert.strictEqual(p, again);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
