'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var savedCache;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeProvider();
            var create = sinon.stub().returns(fake);
            var result = freshRequire(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('registers every probe with its name first and arg types after',
        function () {
            var fake = makeFakeProvider();
            var result = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });

            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
        });

        it('stores the probe returned by addProbe in _rstfy_probes',
        function () {
            var fake = makeFakeProvider();
            var result = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            fake.addProbe.returnValues.forEach(function (probe) {
                assert.strictEqual(result._rstfy_probes[probe.name], probe);
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var fake = makeFakeProvider();
            freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe.lastCall : fake.addProbe
            ));
        });

        it('adds a nextId function that returns incrementing ids',
        function () {
            var fake = makeFakeProvider();
            var result = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('does not throw and returns a stub provider', function () {
            var result = loadFallback();
            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof result[fn], 'function', fn);
            });
        });

        it('stub addProbe returns an object with a fire function',
        function () {
            var result = loadFallback();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            var result = loadFallback();
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('stub methods are callable without error', function () {
            var result = loadFallback();
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.disable();
                result.removeProbe();
            });
        });

        it('nextId starts at 1 and increments', function () {
            var result = loadFallback();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('static (singleton) behaviour', function () {
        it('returns the same provider object on repeated require',
        function () {
            var first = freshRequire(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('shares nextId state between requirers', function () {
            var first = freshRequire(function () {
                throw new Error('nope');
            });
            var a = first.nextId();
            var b = require(DTRACE_PATH).nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
