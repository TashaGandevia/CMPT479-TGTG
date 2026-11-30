const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        };
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('exports a no-op fallback provider', function () {
            const provider = loadFresh(failing);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.fire(), undefined);
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
        });

        it('registers every probe in _rstfy_probes with a fire function', function () {
            const provider = loadFresh(failing);
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns sequentially increasing ids starting at 1', function () {
            const provider = loadFresh(failing);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            const provider = loadFresh(failing);
            const again = require('../lib/dtrace.js');
            assert.strictEqual(provider, again);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createStub;
        let probes;

        function working() {
            probes = [];
            fake = {
                enable: sinon.spy(),
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                })
            };
            createStub = sinon.stub().returns(fake);
            return { createDTraceProvider: createStub };
        }

        it('creates a provider named restify', function () {
            const provider = loadFresh(working);
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            const provider = loadFresh(working);
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(fake.addProbe.callCount, probes.length);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call, i) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    probes[i]);
                assert.strictEqual(call.thisValue, fake);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            loadFresh(working);
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.enable));
        });

        it('attaches nextId to the provider', function () {
            const provider = loadFresh(working);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate provider on a second require', function () {
            loadFresh(working);
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
        });
    });
});
