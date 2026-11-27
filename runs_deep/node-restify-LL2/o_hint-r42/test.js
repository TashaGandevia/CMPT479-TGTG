'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function loadDtrace(dtraceProviderBehaviour) {
    delete require.cache[DTRACE_PATH];

    var originalLoad = Module._load;
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehaviour();
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeProvider() {
    var probe = { fire: sinon.stub() };
    var provider = {
        addProbe: sinon.spy(function () {
            return probe;
        }),
        enable: sinon.stub(),
        fire: sinon.stub(),
        removeProbe: sinon.stub(),
        disable: sinon.stub()
    };
    return { provider: provider, probe: probe };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes as objects with a fire function', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('fallback methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('nextId returns sequential increasing ids starting at 1',
            function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createStub = sinon.stub().returns(fake.provider);
            provider = loadDtrace(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(calls.length, names.length);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], fake.probe);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall ?
                    fake.provider.addProbe : fake.provider.enable));
        });

        it('adds a working nextId function', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('static behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadDtrace(function () {
                throw new Error('nope');
            });
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });

        it('does not re-add probes on repeated require', function () {
            var fake = makeFakeProvider();
            var create = sinon.stub().returns(fake.provider);
            loadDtrace(function () {
                return { createDTraceProvider: create };
            });
            var count = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.strictEqual(create.callCount, 1);
        });
    });
});
