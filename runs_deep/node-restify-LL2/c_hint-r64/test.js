'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var loadStub;
    var savedCacheEntry;

    function freshRequire(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub.restore();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        return require(DTRACE_PATH);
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

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function () {
            return originalLoad.apply(this, arguments);
        });
    });

    afterEach(function () {
        loadStub.restore();
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createStub = sinon.stub().returns(fake);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and exports it', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers probes by name and stores them', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(provider._rstfy_probes);
            var names = fake.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    provider._rstfy_probes[n],
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('passes probe argument types after the name', function () {
            fake.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes having fire', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('adds a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });
});
