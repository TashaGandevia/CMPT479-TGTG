const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(impl) {
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { fire: sinon.stub(), probeName: name };
                }),
                enable: sinon.stub()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            const provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds every probe with its name as the first argument', function () {
            const provider = freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.thisValue, fakeProvider);
            });
            const names = fakeProvider.addProbe
                .getCalls()
                .map(function (c) {
                    return c.args[0];
                })
                .sort();
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names
            );
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            const provider = freshRequire();
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].probeName, name);
            });
        });

        it('passes the probe argument types after the name', function () {
            freshRequire();
            fakeProvider.addProbe.getCalls().forEach(function (call) {
                assert.ok(call.args.length > 1);
                call.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.addProbe.lastCall.calledBefore(
                    fakeProvider.enable.firstCall
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.ok(a >= 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            const first = freshRequire();
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const provider = freshRequire();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function');
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = freshRequire();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const provider = freshRequire();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[name].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[name].fire();
                });
            });
        });

        it('still provides nextId', function () {
            const provider = freshRequire();
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(b, a + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            const first = freshRequire();
            assert.strictEqual(require('../lib/dtrace.js'), first);
        });
    });
});
