const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadStub;

    beforeEach(function () {
        delete require.cache[DTRACE_PATH];
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        const orig = originalLoad;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl(request);
            }
            return orig.apply(this, arguments);
        });
    }

    it('uses dtrace-provider when available and registers all probes', function () {
        const probes = [];
        const fakeProvider = {
            addProbe: sinon.spy(function (name) {
                const p = { name: name, fire: sinon.spy() };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        const createStub = sinon.stub().returns(fakeProvider);
        stubDtraceProvider(function () {
            return { createDTraceProvider: createStub };
        });

        const provider = require('../lib/dtrace.js');

        assert.strictEqual(provider, fakeProvider);
        assert(createStub.calledOnce);
        assert.strictEqual(createStub.firstCall.args[0], 'restify');
        assert(fakeProvider.addProbe.callCount > 0);
        assert(fakeProvider.enable.calledOnce);

        // every probe was registered with its name as first arg and
        // stored in _rstfy_probes
        assert.strictEqual(typeof provider._rstfy_probes, 'object');
        fakeProvider.addProbe.args.forEach(function (args, i) {
            const name = args[0];
            assert.strictEqual(typeof name, 'string');
            assert.strictEqual(provider._rstfy_probes[name], probes[i]);
            args.slice(1).forEach(function (a) {
                assert.strictEqual(typeof a, 'string');
            });
        });
        assert.strictEqual(
            Object.keys(provider._rstfy_probes).length,
            fakeProvider.addProbe.callCount
        );

        // enable is called after all probes are added
        assert(
            fakeProvider.enable.firstCall.calledAfter(
                fakeProvider.addProbe.lastCall
            )
        );
    });

    it('falls back to a no-op provider when dtrace-provider throws', function () {
        stubDtraceProvider(function () {
            throw new Error('Cannot find module dtrace-provider');
        });

        const provider = require('../lib/dtrace.js');

        ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
            function (fn) {
                assert.strictEqual(typeof provider[fn], 'function');
            }
        );
        assert.strictEqual(provider.fire(), undefined);
        assert.strictEqual(provider.enable(), undefined);

        const p = provider.addProbe('x');
        assert.strictEqual(typeof p.fire, 'function');
        assert.strictEqual(p.fire(), undefined);

        const names = Object.keys(provider._rstfy_probes);
        assert(names.length > 0);
        names.forEach(function (n) {
            assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
        });
    });

    it('falls back when createDTraceProvider throws', function () {
        stubDtraceProvider(function () {
            return {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
        });

        const provider = require('../lib/dtrace.js');
        assert.strictEqual(typeof provider.addProbe, 'function');
        assert.strictEqual(typeof provider.nextId, 'function');
        assert(Object.keys(provider._rstfy_probes).length > 0);
    });

    it('adds a nextId function returning incrementing ids starting at 1', function () {
        stubDtraceProvider(function () {
            throw new Error('no dtrace');
        });

        const provider = require('../lib/dtrace.js');
        assert.strictEqual(typeof provider.nextId, 'function');
        assert.strictEqual(provider.nextId(), 1);
        assert.strictEqual(provider.nextId(), 2);
        assert.strictEqual(provider.nextId(), 3);
    });

    it('returns the same singleton provider on repeated require', function () {
        stubDtraceProvider(function () {
            throw new Error('no dtrace');
        });

        const a = require('../lib/dtrace.js');
        const b = require('../lib/dtrace.js');
        assert.strictEqual(a, b);
        assert.strictEqual(a.nextId(), 1);
        assert.strictEqual(b.nextId(), 2);
    });

    it('does not attempt to load dtrace-provider more than once per module load', function () {
        const fakeProvider = {
            addProbe: function () {
                return { fire: function () {} };
            },
            enable: sinon.spy()
        };
        const createStub = sinon.stub().returns(fakeProvider);
        stubDtraceProvider(function () {
            return { createDTraceProvider: createStub };
        });

        require('../lib/dtrace.js');
        require('../lib/dtrace.js');
        assert(createStub.calledOnce);
        assert(fakeProvider.enable.calledOnce);
    });
});
