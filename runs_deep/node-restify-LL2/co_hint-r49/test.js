'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var origLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function throwingBehavior() {
        throw new Error('no dtrace');
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider unavailable', function () {
        it('falls back to a stub provider', function () {
            var provider = loadFresh(throwingBehavior);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes into _rstfy_probes with fire functions', function () {
            var provider = loadFresh(throwingBehavior);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('addProbe of stub returns object with fire', function () {
            var provider = loadFresh(throwingBehavior);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('with dtrace-provider available', function () {
        function makeMock() {
            var mock = {
                addProbe: sinon.spy(function (name) {
                    return {name: name, fire: function () {}};
                }),
                enable: sinon.spy()
            };
            var create = sinon.spy(function () {
                return mock;
            });
            return {mock: mock, create: create};
        }

        it('creates provider named restify', function () {
            var m = makeMock();
            var provider = loadFresh(function () {
                return {createDTraceProvider: m.create};
            });
            assert.ok(m.create.calledOnce);
            assert.strictEqual(m.create.firstCall.args[0], 'restify');
            assert.strictEqual(provider, m.mock);
        });

        it('adds each probe, stores it by name, and enables once', function () {
            var m = makeMock();
            var provider = loadFresh(function () {
                return {createDTraceProvider: m.create};
            });
            var calls = m.mock.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                calls.length);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
            assert.ok(m.mock.enable.calledOnce);
        });
    });

    describe('nextId', function () {
        it('returns incrementing ids', function () {
            var provider = loadFresh(throwingBehavior);
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var provider = loadFresh(throwingBehavior);
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });

        it('creates a new provider after cache is cleared', function () {
            var p1 = loadFresh(throwingBehavior);
            var p2 = loadFresh(throwingBehavior);
            assert.notStrictEqual(p1, p2);
        });
    });
});
