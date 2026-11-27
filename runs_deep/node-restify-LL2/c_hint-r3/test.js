const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let dtraceBehavior;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider' && dtraceBehavior) {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
            provider = freshRequire();
        });

        it('falls back to a no-op provider', function () {
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing integers starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        let provider;
        let mockProvider;
        let createStub;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            dtraceBehavior = function () {
                return { createDTraceProvider: createStub };
            };
            provider = freshRequire();
        });

        it('creates a provider named "restify" and returns it', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, mockProvider);
        });

        it('adds every probe with its name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            const names = mockProvider.addProbe.getCalls().map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe', function () {
            mockProvider.addProbe.getCalls().forEach(function (c) {
                assert.strictEqual(
                    provider._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(mockProvider.enable.calledOnce);
            const lastAdd = mockProvider.addProbe.lastCall;
            assert.ok(mockProvider.enable.calledAfter(lastAdd));
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same cached provider on subsequent requires', function () {
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
