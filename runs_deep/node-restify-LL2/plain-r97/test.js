'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad;
    var savedCache;

    beforeEach(function () {
        origLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    function loadWith(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler();
            }
            return origLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is unavailable', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('exports a no-op provider with the expected methods', function () {
            var p = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof p[m], 'function', m);
            });
            assert.doesNotThrow(function () {
                p.fire();
                p.enable();
                p.removeProbe();
                p.disable();
            });
        });

        it('addProbe returns an object with a fire function', function () {
            var p = loadFallback();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            var p = loadFallback();
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            var p = loadFallback();
            var a = p.nextId();
            var b = p.nextId();
            var c = p.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named restify and returns it', function () {
            var fake = makeFakeProvider();
            var create = sinon.stub().returns(fake);
            var p = loadWith(function () {
                return { createDTraceProvider: create };
            });
            assert.ok(create.calledOnce);
            assert.ok(create.calledWith('restify'));
            assert.strictEqual(p, fake);
        });

        it('adds each probe with its name first and stores the result',
            function () {
                var fake = makeFakeProvider();
                var p = loadWith(function () {
                    return { createDTraceProvider: function () {
                        return fake;
                    } };
                });
                assert.ok(fake.addProbe.callCount > 0);
                var seen = {};
                fake.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    seen[args[0]] = true;
                    args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
                assert.deepStrictEqual(Object.keys(p._rstfy_probes).sort(),
                    Object.keys(seen).sort());
                Object.keys(p._rstfy_probes).forEach(function (n) {
                    assert.strictEqual(p._rstfy_probes[n].name, n);
                });
            });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFakeProvider();
            loadWith(function () {
                return { createDTraceProvider: function () {
                    return fake;
                } };
            });
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall.returnValue ?
                    fake.addProbe : fake.addProbe));
        });

        it('attaches a nextId function that increments', function () {
            var fake = makeFakeProvider();
            var p = loadWith(function () {
                return { createDTraceProvider: function () {
                    return fake;
                } };
            });
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeProvider();
            var create = sinon.spy(function () {
                return fake;
            });
            var p1 = loadWith(function () {
                return { createDTraceProvider: create };
            });
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
