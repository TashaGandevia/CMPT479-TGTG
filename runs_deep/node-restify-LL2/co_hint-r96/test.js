'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function loadFresh(providerFactory) {
    delete require.cache[DTRACE_PATH];
    var original = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return providerFactory();
        }
        return original.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeFakeProvider() {
    var calls = { addProbe: [], enable: 0, create: [] };
    var provider = {
        addProbe: function (name) {
            calls.addProbe.push(Array.prototype.slice.call(arguments));
            return { name: name, fire: function () {} };
        },
        enable: function () {
            calls.enable++;
        },
        fire: function () {}
    };
    var mod = {
        createDTraceProvider: function (name) {
            calls.create.push(name);
            return provider;
        }
    };
    return { mod: mod, provider: provider, calls: calls };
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

        it('returns a stub provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof provider[fn], 'function', fn);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns incrementing integers starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake, provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            provider = loadFresh(function () {
                return fake.mod;
            });
        });

        it('creates a provider named restify', function () {
            assert.deepStrictEqual(fake.calls.create, ['restify']);
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.calls.addProbe.length > 0);
            var names = fake.calls.addProbe.map(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                return args[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
        });

        it('stores the probe objects returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.calls.enable, 1);
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on subsequent requires', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
