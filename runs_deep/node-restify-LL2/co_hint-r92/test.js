'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var savedCache;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('with a working dtrace-provider', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            created = [];
            fake = {
                addProbe: sinon.spy(function () {
                    var probe = { fire: sinon.spy() };
                    created.push(probe);
                    return probe;
                }),
                enable: sinon.spy(),
                fire: sinon.spy()
            };
            fake.createDTraceProvider = sinon.spy(function () {
                return fake;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: fake.createDTraceProvider };
            });
        });

        it('creates the provider named restify and returns it', function () {
            assert.ok(fake.createDTraceProvider.calledOnce);
            assert.equal(fake.createDTraceProvider.firstCall.args[0],
                         'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe with its name as first argument',
        function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.equal(names.length, fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args, i) {
                assert.equal(typeof args[0], 'string');
                assert.strictEqual(provider._rstfy_probes[args[0]],
                                   created[i]);
                // remaining args are probe argument types
                assert.ok(args.length > 1);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fake.enable.calledOnce);
        });

        it('adds a nextId function returning increasing ids', function () {
            assert.equal(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.equal(a, 1);
            assert.equal(b, 2);
            assert.equal(c, 3);
        });

        it('returns the same cached object when required again',
        function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(fake.createDTraceProvider.calledOnce);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.equal(typeof provider[m], 'function', m);
                });
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var p = provider.addProbe('x');
            assert.equal(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.equal(typeof provider._rstfy_probes[n].fire,
                             'function');
            });
        });

        it('provides nextId starting at 1 and incrementing', function () {
            assert.equal(provider.nextId(), 1);
            assert.equal(provider.nextId(), 2);
        });
    });
});
