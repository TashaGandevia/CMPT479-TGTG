'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshLoad(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var provider;
        var createSpy;
        var exported;

        beforeEach(function () {
            provider = makeMockProvider();
            createSpy = sinon.spy(function () {
                return provider;
            });
            exported = freshLoad(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(exported, provider);
        });

        it('adds a probe for each defined probe, name first', function () {
            assert.ok(provider.addProbe.callCount > 0);
            var names = Object.keys(exported._rstfy_probes);
            assert.strictEqual(provider.addProbe.callCount, names.length);
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the created probes in _rstfy_probes', function () {
            Object.keys(exported._rstfy_probes).forEach(function (name) {
                var call = provider.addProbe.args.filter(function (a) {
                    return a[0] === name;
                });
                assert.strictEqual(call.length, 1);
            });
            var returned = provider.addProbe.returnValues;
            Object.keys(exported._rstfy_probes).forEach(function (name) {
                assert.ok(returned.indexOf(exported._rstfy_probes[name]) !== -1);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(provider.enable.calledAfter(provider.addProbe.lastCall));
        });

        it('adds a nextId function producing increasing ids', function () {
            assert.strictEqual(typeof exported.nextId, 'function');
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, exported);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var exported;

        beforeEach(function () {
            exported = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof exported[m], 'function');
                }
            );
            assert.strictEqual(exported.enable(), undefined);
            assert.strictEqual(exported.fire(), undefined);
            assert.strictEqual(exported.disable(), undefined);
            assert.strictEqual(exported.removeProbe(), undefined);
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var names = Object.keys(exported._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = exported._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('addProbe returns an object with fire', function () {
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('still provides nextId', function () {
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var exported = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof exported.addProbe, 'function');
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.ok(Object.keys(exported._rstfy_probes).length > 0);
        });
    });
});
