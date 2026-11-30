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

    function mockDtraceProvider(impl) {
        loadStub.callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl(request);
            }
            return originalLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load');
        loadStub.callsFake(function () {
            return originalLoad.apply(this, arguments);
        });
    });

    afterEach(function () {
        loadStub.restore();
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with fire functions', function () {
            const provider = freshRequire();
            const probes = provider._rstfy_probes;
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof probes[name].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[name].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            const provider = freshRequire();
            const p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            mockDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            const provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;

        beforeEach(function () {
            let counter = 0;
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, idx: counter++ };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify', function () {
            const provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds every probe with its name first and arg types after', function () {
            freshRequire();
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes keyed by name', function () {
            const provider = freshRequire();
            const names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].probeName, name);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshRequire();
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe));
        });

        it('adds a nextId function that increments from 1', function () {
            const provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const a = freshRequire();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.ok(createStub.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
