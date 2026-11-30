'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    function loadWith(fakeLoader) {
        clearCache();
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return fakeLoader();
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
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        Module._load = origLoad;
        clearCache();
    });

    after(function () {
        clearCache();
    });

    describe('with dtrace-provider available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fake;
            });
            provider = loadWith(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe with its name as first argument',
        function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probe objects returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
            });
            var returned = fake.addProbe.returnValues;
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.ok(returned.indexOf(provider._rstfy_probes[name]) !==
                    -1);
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('resets the id counter when module is freshly loaded',
        function () {
            provider.nextId();
            provider.nextId();
            var fake2 = makeFakeProvider();
            var p2 = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return fake2;
                    }
                };
            });
            assert.strictEqual(p2, fake2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('still provides nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
        });
    });
});
