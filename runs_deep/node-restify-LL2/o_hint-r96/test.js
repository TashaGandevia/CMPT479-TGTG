'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad;

    function loadFresh(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load', function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceImpl instanceof Error) {
                    throw dtraceImpl;
                }
                return dtraceImpl;
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('exports a fallback provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
             'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes that have a fire function', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns increasing integers starting at 1', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var fake;
        var created;

        beforeEach(function () {
            created = [];
            fake = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function (name) {
                    var probe = { name: name, fire: sinon.spy() };
                    created.push(probe);
                    return probe;
                })
            };
            var dtraceMod = {
                createDTraceProvider: sinon.spy(function () {
                    return fake;
                })
            };
            dtraceMod.createDTraceProvider.fake = true;
            provider = loadFresh(dtraceMod);
            fake._mod = dtraceMod;
        });

        it('returns the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fake);
            assert.ok(fake._mod.createDTraceProvider.calledOnce);
            assert.ok(fake._mod.createDTraceProvider.calledWith('restify'));
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                // remaining args are probe argument types
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], created[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.enable));
        });

        it('attaches a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('returns the same provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
