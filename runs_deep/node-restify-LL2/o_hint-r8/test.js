const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCacheEntry;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    // Load lib/dtrace.js fresh, with `dtrace-provider` replaced by `impl`
    // (a function called in place of require('dtrace-provider')).
    function loadWith(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function loadWithoutDtrace() {
        return loadWith(function () {
            throw new Error('Cannot find module dtrace-provider');
        });
    }

    function makeMockProvider() {
        const provider = {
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

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a stub provider with the expected API', function () {
            const provider = loadWithoutDtrace();

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('stub addProbe returns an object with a fire function', function () {
            const provider = loadWithoutDtrace();
            const probe = provider.addProbe('x');

            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            const provider = loadWithoutDtrace();
            const probes = provider._rstfy_probes;

            assert.strictEqual(typeof probes, 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('stub methods do not throw', function () {
            const provider = loadWithoutDtrace();
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify"', function () {
            const mock = makeMockProvider();
            const createSpy = sinon.spy(function () {
                return mock;
            });
            const result = loadWith(function () {
                return { createDTraceProvider: createSpy };
            });

            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            const mock = makeMockProvider();
            const result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return mock;
                    }
                };
            });

            assert.ok(mock.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                mock.addProbe.callCount
            );

            mock.addProbe.getCalls().forEach(function (call) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                // the probe returned by addProbe is stored under its name
                assert.strictEqual(result._rstfy_probes[name], call.returnValue);
                assert.strictEqual(call.returnValue.name, name);
                // remaining args are the probe argument types
                call.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('calls enable exactly once, after all probes are added', function () {
            const mock = makeMockProvider();
            loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        return mock;
                    }
                };
            });

            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(mock.enable.calledAfter(mock.addProbe.lastCall));
        });

        it('falls back to stub if createDTraceProvider throws', function () {
            const result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('returns sequentially increasing integers starting at 1', function () {
            const provider = loadWithoutDtrace();

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('starts from 1 again on a fresh module load', function () {
            let provider = loadWithoutDtrace();
            provider.nextId();
            provider.nextId();

            provider = loadWithoutDtrace();
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider object on repeated require', function () {
            const first = loadWithoutDtrace();
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
