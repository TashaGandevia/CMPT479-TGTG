const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function freshRequire(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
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
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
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
                    assert.doesNotThrow(function () {
                        provider._rstfy_probes[n].fire(function () {});
                    });
                });
            });

        it('fallback methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same cached provider on repeated require',
            function () {
                const again = require(DTRACE_PATH);
                assert.strictEqual(again, provider);
            });

        it('a fresh load gets a new provider whose ids restart', function () {
            provider.nextId();
            provider.nextId();
            const other = freshRequire(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(other, provider);
            assert.strictEqual(other.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let mockProvider;
        let createStub;
        let provider;

        beforeEach(function () {
            mockProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mockProvider);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mockProvider.addProbe.callCount > 0);
            mockProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1, 'probe has argument types');
            });
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            const names = mockProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(mockProvider.enable.calledOnce);
        });

        it('enables after adding probes', function () {
            const lastAdd = mockProvider.addProbe.lastCall;
            assert.ok(mockProvider.enable.calledAfter(lastAdd));
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on repeated require',
            function () {
                require(DTRACE_PATH);
                require(DTRACE_PATH);
                assert.ok(createStub.calledOnce);
                assert.ok(mockProvider.enable.calledOnce);
            });
    });
});
