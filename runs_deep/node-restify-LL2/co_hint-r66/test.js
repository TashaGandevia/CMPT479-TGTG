const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCacheEntry;

    function loadFresh(dtraceStub) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request, parent, isMain) {
            if (request === 'dtrace-provider') {
                return dtraceStub(request);
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeFakeProvider() {
        return {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    describe('with dtrace-provider available', function () {
        let fake;
        let createStub;
        let provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            assert.ok(fake.addProbe.callCount > 0);
            const names = fake.addProbe.getCalls().map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider after adding probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function returning incrementing ids from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (static)', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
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

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire, 'function');
            });
        });

        it('provides nextId that increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
