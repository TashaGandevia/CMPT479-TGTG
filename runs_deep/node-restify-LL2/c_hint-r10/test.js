const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let originalLoad;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), probeArgs: [].slice.call(arguments) };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    function stubDtraceModule(impl) {
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
        });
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
            stubDtraceModule(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback provider with the no-op API', function () {
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            const probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
            });
        });

        it('defines nextId returning incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;
        let provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createStub = sinon.stub().returns(fake);
            stubDtraceModule(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshRequire();
        });

        it('creates a provider named "restify" and exports it', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            assert.ok(fake.addProbe.callCount > 0);
            const names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes), names);

            fake.addProbe.args.forEach(function (args, i) {
                const returned = fake.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[args[0]], returned);
                // probe argument types follow the name
                assert.ok(args.length > 1);
            });
        });

        it('calls addProbe with the provider as this', function () {
            assert.ok(fake.addProbe.alwaysCalledOn(fake));
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('adds nextId which increments sequentially', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when dtrace-provider creation throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceModule(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            const provider = freshRequire();
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('static behaviour', function () {
        it('returns the same provider on repeated requires (cached)', function () {
            stubDtraceModule(function () {
                throw new Error('missing');
            });
            const a = freshRequire();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            const id = a.nextId();
            assert.strictEqual(b.nextId(), id + 1);
        });
    });
});
