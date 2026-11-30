const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtrace(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    function loadWithoutDtrace() {
        return loadWithDtrace(function () {
            throw new Error('Cannot find module dtrace-provider');
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            const provider = loadWithoutDtrace();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('registers probes with fire functions', function () {
            const provider = loadWithoutDtrace();

            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                assert.strictEqual(provider._rstfy_probes[n].fire(),
                    undefined);
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            const provider = loadWithoutDtrace();

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            const first = loadWithoutDtrace();
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a "restify" provider, adds probes and enables it',
            function () {
                const probes = [];
                const fakeProvider = {
                    addProbe: sinon.spy(function () {
                        const p = {fire: sinon.spy()};
                        probes.push(p);
                        return p;
                    }),
                    enable: sinon.spy()
                };
                const createDTraceProvider =
                    sinon.stub().returns(fakeProvider);

                const provider = loadWithDtrace(function () {
                    return {createDTraceProvider: createDTraceProvider};
                });

                assert.strictEqual(provider, fakeProvider);
                assert.ok(createDTraceProvider.calledOnce);
                assert.ok(createDTraceProvider.calledWith('restify'));

                assert.ok(fakeProvider.addProbe.callCount > 0);
                assert.strictEqual(fakeProvider.addProbe.callCount,
                    probes.length);
                assert.ok(fakeProvider.enable.calledOnce);

                // every probe added is stored under its name
                fakeProvider.addProbe.args.forEach(function (args, i) {
                    assert.strictEqual(typeof args[0], 'string');
                    assert.strictEqual(provider._rstfy_probes[args[0]],
                        probes[i]);
                });
                assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                    probes.length);

                // enable called after all probes were added
                assert.ok(fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall));
            });

        it('adds nextId to the provider', function () {
            const fakeProvider = {
                addProbe: function () {
                    return {fire: function () {}};
                },
                enable: function () {}
            };

            const provider = loadWithDtrace(function () {
                return {
                    createDTraceProvider: function () {
                        return fakeProvider;
                    }
                };
            });

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            const provider = loadWithDtrace(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });

        it('does not re-create provider on second require', function () {
            const createDTraceProvider = sinon.stub().returns({
                addProbe: function () {
                    return {fire: function () {}};
                },
                enable: function () {}
            });

            const first = loadWithDtrace(function () {
                return {createDTraceProvider: createDTraceProvider};
            });
            const second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.ok(createDTraceProvider.calledOnce);
        });
    });
});
