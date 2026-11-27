'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.stub().returns(provider)
        };

        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtrace;
            }
            return originalLoad.apply(this, arguments);
        };

        var exported = require('../lib/dtrace.js');
        return { exported: exported, provider: provider, dtrace: dtrace };
    }

    function loadWithoutDtrace() {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                throw new Error('Cannot find module dtrace-provider');
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var r = loadWithFakeDtrace();
            assert.ok(r.dtrace.createDTraceProvider.calledOnce);
            assert.ok(r.dtrace.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(r.exported, r.provider);
        });

        it('adds each probe with its name as the first argument', function () {
            var r = loadWithFakeDtrace();
            var calls = r.provider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
            });
            var names = calls.map(function (a) { return a[0]; });
            assert.strictEqual(
                new Set(names).size,
                names.length,
                'probe names should be unique'
            );
        });

        it('stores the created probes in _rstfy_probes', function () {
            var r = loadWithFakeDtrace();
            var probes = r.exported._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var keys = Object.keys(probes);
            assert.strictEqual(keys.length, r.provider.addProbe.callCount);
            keys.forEach(function (k) {
                assert.strictEqual(probes[k].name, k);
                assert.strictEqual(typeof probes[k].fire, 'function');
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var r = loadWithFakeDtrace();
                assert.ok(r.provider.enable.calledOnce);
                assert.ok(
                    r.provider.enable.calledAfter(
                        r.provider.addProbe.lastCall.spyCall ||
                            r.provider.addProbe
                    )
                );
            });

        it('adds a nextId function that returns increasing ids', function () {
            var r = loadWithFakeDtrace();
            assert.strictEqual(typeof r.exported.nextId, 'function');
            var a = r.exported.nextId();
            var b = r.exported.nextId();
            var c = r.exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var r = loadWithFakeDtrace();
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, r.exported);
            assert.ok(r.dtrace.createDTraceProvider.calledOnce);
            assert.ok(r.provider.enable.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var p = loadWithoutDtrace();
            assert.strictEqual(typeof p, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof p[m], 'function', m);
                });
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var p = loadWithoutDtrace();
                var probe = p.addProbe('x');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });

        it('populates _rstfy_probes with no-op probes', function () {
            var p = loadWithoutDtrace();
            var keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof p._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var p = loadWithoutDtrace();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            Module._load = function (request) {
                if (request === 'dtrace-provider') {
                    return {
                        createDTraceProvider: function () {
                            throw new Error('boom');
                        }
                    };
                }
                return originalLoad.apply(this, arguments);
            };
            var p = require('../lib/dtrace.js');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(typeof p.addProbe('y').fire, 'function');
        });
    });
});
