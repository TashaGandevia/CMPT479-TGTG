const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCache;

    function loadFresh(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderImpl();
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        function load() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('exports a fallback provider with no-op methods', function () {
            const p = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof p[m], 'function', m);
                }
            );
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            const probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
        });

        it('registers probes in _rstfy_probes with fire functions', function () {
            const p = load();
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            const names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            const p = load();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            const p = load();
            assert.strictEqual(require(DTRACE_PATH), p);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;
        let addProbeStub;
        let enableStub;
        let probes;

        function load() {
            probes = [];
            addProbeStub = sinon.spy(function () {
                const probe = { fire: sinon.stub() };
                probes.push(probe);
                return probe;
            });
            enableStub = sinon.stub();
            fake = {
                addProbe: addProbeStub,
                enable: enableStub,
                fire: sinon.stub()
            };
            createStub = sinon.stub().returns(fake);
            return loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        }

        it('creates a provider named restify and returns it', function () {
            const p = load();
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(p, fake);
        });

        it('adds each probe with its name as the first argument', function () {
            const p = load();
            assert.ok(addProbeStub.callCount > 0);
            const names = addProbeStub.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(Object.keys(p._rstfy_probes), names);
            names.forEach(function (n, i) {
                assert.strictEqual(p._rstfy_probes[n], probes[i]);
            });
            addProbeStub.args.forEach(function (a) {
                assert.ok(a.length > 1, 'probe types should follow name');
            });
        });

        it('enables the provider once after adding probes', function () {
            load();
            assert.ok(enableStub.calledOnce);
            assert.ok(enableStub.calledAfter(addProbeStub.lastCall.proxy || addProbeStub));
        });

        it('attaches nextId to the provider', function () {
            const p = load();
            assert.strictEqual(typeof p.nextId, 'function');
            const a = p.nextId();
            const b = p.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-initialize on repeated require', function () {
            const p = load();
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, p);
            assert.ok(createStub.calledOnce);
            assert.ok(enableStub.calledOnce);
        });
    });
});
