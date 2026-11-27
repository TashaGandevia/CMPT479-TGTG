'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeLoader) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return fakeLoader();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require('../lib/dtrace.js');
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createSpy;
        var provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1);
            });
        });

        it('stores the probe returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh(function () {
                throw new Error('nope');
            });
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('creates an independent provider on fresh load', function () {
            var a = loadFresh(function () {
                throw new Error('nope');
            });
            a.nextId();
            var b = loadFresh(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
