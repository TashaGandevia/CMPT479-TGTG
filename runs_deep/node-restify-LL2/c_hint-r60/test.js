'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad;

    beforeEach(function () {
        origLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtrace(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function loadWithoutDtrace() {
        return loadWithDtrace(function () {
            throw new Error('Cannot find module dtrace-provider');
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadWithoutDtrace();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
        });

        it('registers probes with fireable no-op probe objects', function () {
            var provider = loadWithoutDtrace();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('addProbe on fallback returns object with fire', function () {
            var provider = loadWithoutDtrace();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;
        var probeCounter;

        beforeEach(function () {
            probeCounter = 0;
            fake = {
                addProbe: sinon.spy(function () {
                    return { id: ++probeCounter, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = loadWithDtrace(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify and returns it', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name first and stores it', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount);

            fake.addProbe.getCalls().forEach(function (call, i) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.thisValue, fake);
                assert.strictEqual(provider._rstfy_probes[name].id, i + 1);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.strictEqual(fake.enable.callCount, 1);
                assert.ok(fake.enable.calledAfter(
                    fake.addProbe.lastCall));
            });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadWithoutDtrace();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            var id = a.nextId();
            assert.strictEqual(b.nextId(), id + 1);
        });

        it('creates a fresh provider after cache is cleared', function () {
            var a = loadWithoutDtrace();
            a.nextId();
            a.nextId();
            delete require.cache[DTRACE_PATH];
            var b = loadWithoutDtrace();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
