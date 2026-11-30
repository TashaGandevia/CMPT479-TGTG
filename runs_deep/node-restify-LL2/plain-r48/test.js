'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var dtraceBehavior;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('exports a stub provider with the expected methods', function () {
            var provider = loadFresh();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var provider = loadFresh();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = loadFresh();
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var probeCounter;

        beforeEach(function () {
            probeCounter = 0;
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, idx: probeCounter++, fire: sinon.spy() };
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            dtraceBehavior = function () {
                return {
                    createDTraceProvider: sinon.spy(function () {
                        return fake;
                    })
                };
            };
        });

        it('creates a provider named "restify" and returns it', function () {
            var created = [];
            dtraceBehavior = function () {
                return {
                    createDTraceProvider: function (name) {
                        created.push(name);
                        return fake;
                    }
                };
            };
            var provider = loadFresh();
            assert.deepStrictEqual(created, ['restify']);
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                // remaining args are probe argument type descriptors
                assert.ok(args.length > 1);
            });
        });

        it('stores the probe returned by addProbe under its name', function () {
            var provider = loadFresh();
            fake.addProbe.args.forEach(function (args, i) {
                var probe = provider._rstfy_probes[args[0]];
                assert.strictEqual(probe, fake.addProbe.returnValues[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            loadFresh();
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe.lastCall : fake.addProbe));
        });

        it('adds nextId to the provider', function () {
            var provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated requires', function () {
            dtraceBehavior = function () {
                throw new Error('nope');
            };
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
