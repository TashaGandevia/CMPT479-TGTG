const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadBehavior;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    beforeEach(function () {
        originalLoad = Module._load;
        loadBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider' && loadBehavior) {
                return loadBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function makeMockProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        return provider;
    }

    describe('with a working dtrace-provider', function () {
        let provider;
        let createStub;

        beforeEach(function () {
            provider = makeMockProvider();
            createStub = sinon.stub().returns(provider);
            loadBehavior = function () {
                return { createDTraceProvider: createStub };
            };
        });

        it('creates a provider named "restify"', function () {
            const result = freshRequire();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers probes and stores them in _rstfy_probes', function () {
            const result = freshRequire();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(provider.addProbe.callCount, names.length);
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
            });
            provider.addProbe.returnValues.forEach(function (probe) {
                assert.strictEqual(result._rstfy_probes[probe.name], probe);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshRequire();
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            const result = freshRequire();
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on repeated requires (cached)', function () {
            const first = freshRequire();
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            loadBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('falls back to a no-op provider', function () {
            const result = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof result[fn], 'function', fn);
                }
            );
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const result = freshRequire();
            const probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with fallback probes', function () {
            const result = freshRequire();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('still provides nextId', function () {
            const result = freshRequire();
            const a = result.nextId();
            assert.strictEqual(result.nextId(), a + 1);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to a no-op provider', function () {
            loadBehavior = function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            };
            const result = freshRequire();
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });
});
