const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

/**
 * Loads a fresh copy of lib/dtrace.js with 'dtrace-provider' replaced by
 * the given behaviour.
 * @param {Function} onDtraceRequire - called when dtrace-provider is required
 * @returns {Object} the module export
 */
function loadFresh(onDtraceRequire) {
    clearCache();
    const origLoad = Module._load;
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return onDtraceRequire();
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
        });

        it('registers probes with a fire function', function () {
            const probes = provider._rstfy_probes;
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function', n);
                assert.doesNotThrow(function () {
                    probes[n].fire();
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same object on subsequent requires (cached)', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let create;
        let provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            create = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: create };
            });
        });

        it('creates the provider named "restify"', function () {
            assert.ok(create.calledOnce);
            assert.ok(create.calledWithExactly('restify'));
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            const names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('passes probe argument types after the name', function () {
            fake.addProbe.args.forEach(function (a) {
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after all probes are added', function () {
            assert.ok(fake.enable.calledOnce);
            const last = fake.addProbe.lastCall;
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.getCall(fake.addProbe.callCount - 1)));
            assert.ok(last);
        });

        it('adds nextId which increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-initialize when required again', function () {
            const again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(create.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
