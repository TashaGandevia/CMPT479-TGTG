'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;
    var savedCacheEntry;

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

    // Loads a fresh copy of lib/dtrace.js. If `fake` is given, the
    // 'dtrace-provider' module is replaced by one returning it; if `fake` is
    // null, requiring 'dtrace-provider' throws.
    function loadFresh(fake) {
        delete require.cache[DTRACE_PATH];
        var createSpy = sinon.spy(function () {
            return fake;
        });

        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (fake === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return { createDTraceProvider: createSpy };
            }
            return originalLoad.apply(this, arguments);
        });

        var result;
        try {
            result = require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
        return { provider: result, createSpy: createSpy };
    }

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(null).provider;
        });

        it('exports a no-op provider with the expected interface', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            var res = loadFresh(fake);
            provider = res.provider;
            createSpy = res.createSpy;
        });

        it('creates the provider named "restify" and returns it', function () {
            assert.ok(createSpy.calledOnce);
            assert.ok(createSpy.calledWith('restify'));
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes keyed by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('calls enable exactly once, after all probes are added', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('nextId returns incrementing integers starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var res = loadFresh(null);
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, res.provider);
        });

        it('keeps nextId state per module instance', function () {
            var a = loadFresh(null).provider;
            a.nextId();
            a.nextId();
            var b = loadFresh(null).provider;
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
