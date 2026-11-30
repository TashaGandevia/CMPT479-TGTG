const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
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
        clearCache();
    });

    afterEach(function () {
        Module._load = originalLoad;
        clearCache();
        sinon.restore();
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider, adds probes and enables it', function () {
            const addedProbes = [];
            const fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    const probe = { name: name, fire: sinon.spy() };
                    addedProbes.push(probe);
                    return probe;
                }),
                enable: sinon.spy()
            };
            const createStub = sinon.stub().returns(fakeProvider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });

            const provider = require('../lib/dtrace.js');

            assert.strictEqual(provider, fakeProvider);
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.ok(fakeProvider.enable.calledOnce);

            // enable is called after all probes are added
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );

            // every probe was registered by name and stored
            const names = fakeProvider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n], addedProbes[i]);
            });

            // addProbe is invoked with the provider as `this`
            fakeProvider.addProbe.getCalls().forEach(function (c) {
                assert.strictEqual(c.thisValue, fakeProvider);
            });
        });

        it('adds nextId to the provider', function () {
            const fakeProvider = {
                addProbe: function () {
                    return { fire: function () {} };
                },
                enable: function () {}
            };
            mockDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return fakeProvider;
                    }
                };
            });

            const provider = require('../lib/dtrace.js');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const provider = require('../lib/dtrace.js');

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);

            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes with fire functions', function () {
            const provider = require('../lib/dtrace.js');

            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            const provider = require('../lib/dtrace.js');

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            mockDtraceProvider(function () {
                throw new Error('missing');
            });

            const a = require('../lib/dtrace.js');
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });

        it('creates a fresh provider when module is reloaded', function () {
            mockDtraceProvider(function () {
                throw new Error('missing');
            });

            const a = require('../lib/dtrace.js');
            a.nextId();
            clearCache();
            const b = require('../lib/dtrace.js');

            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
