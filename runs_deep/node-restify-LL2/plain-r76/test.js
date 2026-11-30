const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function loadWith(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    afterEach(function () {
        if (originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
        });

        it('registers probes in _rstfy_probes, each with a fire function',
            function () {
                assert.strictEqual(typeof provider._rstfy_probes, 'object');
                const names = Object.keys(provider._rstfy_probes);
                assert.ok(names.length > 0);
                names.forEach(function (n) {
                    assert.strictEqual(
                        typeof provider._rstfy_probes[n].fire, 'function');
                    // should not throw
                    provider._rstfy_probes[n].fire(function () {});
                });
            });

        it('stub methods do not throw', function () {
            provider.fire();
            provider.enable();
            provider.disable();
            provider.removeProbe();
            assert.strictEqual(typeof provider.addProbe('x'), 'object');
        });

        it('nextId returns sequentially increasing ids starting at 1',
            function () {
                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
                assert.strictEqual(provider.nextId(), 3);
            });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            let counter = 0;
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: function () {}, id: ++counter };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadWith(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            const called = fakeProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(called.sort(), names.slice().sort());
        });

        it('stores the probe returned by addProbe under its name', function () {
            fakeProvider.addProbe.args.forEach(function (a, i) {
                const result = fakeProvider.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[a[0]], result);
            });
        });

        it('calls addProbe with this set to the provider', function () {
            assert.ok(fakeProvider.addProbe.alwaysCalledOn(fakeProvider));
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall));
            });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-create the provider on repeated require', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
