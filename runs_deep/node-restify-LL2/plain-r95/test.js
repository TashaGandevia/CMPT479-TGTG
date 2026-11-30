const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    const origLoad = Module._load;

    function freshRequire(mockBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return mockBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMockProvider() {
        const provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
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

        it('exports a fallback provider with the no-op API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
        });

        it('fallback addProbe returns an object with fire()', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes into _rstfy_probes', function () {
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

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            const mock = makeMockProvider();
            const createStub = sinon.stub().returns(mock);
            const result = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock);
        });

        it('adds every probe with its name first and stores the result', function () {
            const mock = makeMockProvider();
            const result = freshRequire(function () {
                return { createDTraceProvider: () => mock };
            });

            assert.ok(mock.addProbe.callCount > 0);
            const names = [];
            mock.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                names.push(call.args[0]);
                assert.strictEqual(call.thisValue, mock);
                assert.strictEqual(
                    result._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('enables the provider exactly once, after adding probes', function () {
            const mock = makeMockProvider();
            freshRequire(function () {
                return { createDTraceProvider: () => mock };
            });
            assert.ok(mock.enable.calledOnce);
            assert.ok(mock.enable.calledAfter(mock.addProbe));
        });

        it('attaches nextId to the provider', function () {
            const mock = makeMockProvider();
            const result = freshRequire(function () {
                return { createDTraceProvider: () => mock };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const first = freshRequire(function () {
                throw new Error('no dtrace');
            });
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
