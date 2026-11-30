const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let origLoad;
    let mode;
    let fakeProvider;
    let createStub;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        origLoad = Module._load;
        mode = 'fake';
        fakeProvider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        createStub = sinon.stub().returns(fakeProvider);
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (mode === 'throw') {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return { createDTraceProvider: createStub };
            }
            return origLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify"', function () {
            const provider = loadFresh();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const provider = loadFresh();
            const calls = fakeProvider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            const names = calls.map(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            calls.forEach(function (c) {
                assert.strictEqual(
                    provider._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            loadFresh();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            mode = 'throw';
        });

        it('falls back to a no-op provider', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(createStub.callCount, 0);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = loadFresh();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            const provider = loadFresh();
            const keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('still provides nextId', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same singleton on repeated require', function () {
            const a = loadFresh();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('nextId state is shared across requires', function () {
            const a = loadFresh();
            assert.strictEqual(a.nextId(), 1);
            const b = require('../lib/dtrace.js');
            assert.strictEqual(b.nextId(), 2);
        });
    });
});
