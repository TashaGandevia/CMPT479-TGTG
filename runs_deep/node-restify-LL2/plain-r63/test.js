'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(fakeDtraceModule, shouldThrow) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (shouldThrow) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtraceModule;
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
        }
    }

    function makeFake() {
        var provider = {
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
                return provider;
            })
        };
        return { provider: provider, mod: mod };
    }

    afterEach(function () {
        if (loadStub && loadStub.restore && Module._load !== originalLoad) {
            loadStub.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(null, true);
        });

        it('exports a fallback provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x', 'char *');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var provider;

        beforeEach(function () {
            fake = makeFake();
            provider = loadFresh(fake.mod, false);
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.mod.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name first, followed by type strings', function () {
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes keyed by name', function () {
            var calls = fake.provider.addProbe.getCalls();
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                calls.length);
            calls.forEach(function (c) {
                var probe = provider._rstfy_probes[c.args[0]];
                assert.ok(probe);
                assert.strictEqual(probe.name, c.args[0]);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(null, true);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-enable or re-add probes on second require', function () {
            var fake = makeFake();
            loadFresh(fake.mod, false);
            var adds = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, adds);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
