const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let loadStub;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    it('falls back to a no-op provider when dtrace-provider cannot be loaded', function () {
        const provider = loadFresh(function () {
            throw new Error('Cannot find module');
        });

        assert.strictEqual(typeof provider.fire, 'function');
        assert.strictEqual(typeof provider.enable, 'function');
        assert.strictEqual(typeof provider.addProbe, 'function');
        assert.strictEqual(typeof provider.removeProbe, 'function');
        assert.strictEqual(typeof provider.disable, 'function');
        assert.strictEqual(typeof provider.nextId, 'function');

        const probe = provider.addProbe('x');
        assert.strictEqual(typeof probe.fire, 'function');
        assert.doesNotThrow(function () {
            probe.fire();
            provider.fire();
        });
    });

    it('registers every probe in _rstfy_probes', function () {
        const provider = loadFresh(function () {
            throw new Error('nope');
        });

        const names = Object.keys(provider._rstfy_probes);
        assert.ok(names.length > 0);
        names.forEach(function (n) {
            assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
        });
    });

    it('uses dtrace-provider when available', function () {
        const added = [];
        const fake = {
            addProbe: sinon.spy(function (name) {
                const p = { name: name, fire: function () {} };
                added.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        const create = sinon.spy(function () {
            return fake;
        });

        const provider = loadFresh(function () {
            return { createDTraceProvider: create };
        });

        assert.strictEqual(provider, fake);
        assert.ok(create.calledOnce);
        assert.strictEqual(create.firstCall.args[0], 'restify');
        assert.ok(fake.addProbe.callCount > 0);
        assert.ok(fake.enable.calledOnce);

        // enable is called after all probes were added
        assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));

        assert.strictEqual(
            Object.keys(provider._rstfy_probes).length,
            fake.addProbe.callCount
        );
        added.forEach(function (p) {
            assert.strictEqual(provider._rstfy_probes[p.name], p);
        });
        fake.addProbe.args.forEach(function (args) {
            assert.strictEqual(typeof args[0], 'string');
            // remaining args are the probe argument types
            args.slice(1).forEach(function (a) {
                assert.strictEqual(typeof a, 'string');
            });
        });
        assert.strictEqual(typeof provider.nextId, 'function');
    });

    it('nextId returns increasing integers', function () {
        const provider = loadFresh(function () {
            throw new Error('nope');
        });

        const a = provider.nextId();
        const b = provider.nextId();
        const c = provider.nextId();
        assert.strictEqual(a, 1);
        assert.strictEqual(b, 2);
        assert.strictEqual(c, 3);
    });

    it('returns the same provider on subsequent requires (cached)', function () {
        const first = loadFresh(function () {
            throw new Error('nope');
        });
        const second = require(DTRACE_PATH);
        assert.strictEqual(first, second);
    });

    it('creates a new provider (and fresh ids) after cache reset', function () {
        const first = loadFresh(function () {
            throw new Error('nope');
        });
        first.nextId();
        first.nextId();
        const second = loadFresh(function () {
            throw new Error('nope');
        });
        assert.notStrictEqual(first, second);
        assert.strictEqual(second.nextId(), 1);
    });
});
