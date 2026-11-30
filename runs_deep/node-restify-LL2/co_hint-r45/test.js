'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderImpl) {
    // dtraceProviderImpl: function(request) -> module, or throws
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderImpl();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('registers probes with fire functions', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                // should not throw
                probes[n].fire(function () {});
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('stub methods do not throw', function () {
            provider.fire();
            provider.enable();
            provider.disable();
            provider.removeProbe();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var fake;
        var created;

        beforeEach(function () {
            created = [];
            fake = {
                addProbe: sinon.spy(function (name) {
                    return {name: name, fire: sinon.spy()};
                }),
                enable: sinon.spy()
            };
            provider = loadFresh(function () {
                return {
                    createDTraceProvider: function (name) {
                        created.push(name);
                        return fake;
                    }
                };
            });
        });

        it('creates the provider named restify and returns it', function () {
            assert.deepStrictEqual(created, ['restify']);
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with name first followed by arg types', function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.ok(fake.addProbe.alwaysCalledOn(fake));
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall.spy || fake.addProbe));
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
