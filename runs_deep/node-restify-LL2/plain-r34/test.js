const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCache;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = loadFresh();
        });

        it('returns a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('stub addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.ok(provider._rstfy_probes);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let probes;
        let provider;

        beforeEach(function () {
            probes = [];
            fake = {
                addProbe: sinon.spy(function () {
                    const probe = { fire: sinon.spy() };
                    probes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            mockDtraceProvider(function () {
                return {
                    createDTraceProvider: sinon.stub().callsFake(function (n) {
                        fake.providerName = n;
                        return fake;
                    })
                };
            });
            provider = loadFresh();
        });

        it('uses the provider created by dtrace-provider named "restify"', function () {
            assert.strictEqual(provider, fake);
            assert.strictEqual(fake.providerName, 'restify');
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(call.thisValue, fake);
            });
        });

        it('stores returned probes in _rstfy_probes keyed by name', function () {
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
            fake.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    probes[i]
                );
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.enable
                ) || fake.addProbe.callCount === 0
            );
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
