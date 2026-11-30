'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;
    var savedCache;

    function loadFresh(fakeDtraceModule) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(
            function (request) {
                if (request === 'dtrace-provider') {
                    if (fakeDtraceModule instanceof Error) {
                        throw fakeDtraceModule;
                    }
                    return fakeDtraceModule;
                }
                return originalLoad.apply(this, arguments);
            }
        );
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, mod: mod };
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(fake.mod);

            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.mod.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(fake.mod);

            assert.ok(fake.provider.addProbe.callCount > 0);
            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length >= 1);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });

            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe in _rstfy_probes',
            function () {
            var fake = makeFakeProvider();
            var result = loadFresh(fake.mod);

            Object.keys(result._rstfy_probes).forEach(function (name) {
                assert.strictEqual(result._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            var fake = makeFakeProvider();
            loadFresh(fake.mod);

            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(fake.mod);

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var fake = makeFakeProvider();
            var first = loadFresh(fake.mod);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.strictEqual(fake.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(new Error('Cannot find module'));

            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function', fn);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
            var result = loadFresh(new Error('nope'));
            var probe = result.addProbe('x', 'int');

            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFresh(new Error('nope'));

            assert.strictEqual(typeof result._rstfy_probes, 'object');
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var result = loadFresh(new Error('nope'));

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            assert.strictEqual(b, a + 1);
        });

        it('returns the same object on subsequent requires', function () {
            var first = loadFresh(new Error('nope'));
            assert.strictEqual(require(DTRACE_PATH), first);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var mod = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            var result = loadFresh(mod);

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(typeof result._rstfy_probes, 'object');
        });
    });
});
