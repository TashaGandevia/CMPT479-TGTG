const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let dtraceBehavior;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('falls back to a no-op provider', function () {
            const provider = loadFresh();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('registers all probes in _rstfy_probes with fire()', function () {
            const provider = loadFresh();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                provider._rstfy_probes[n].fire();
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            const provider = loadFresh();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            const a = loadFresh();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let createSpy;

        beforeEach(function () {
            fake = {
                probes: [],
                enable: sinon.spy(),
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy(), name: arguments[0] };
                    return p;
                })
            };
            createSpy = sinon.spy(function () {
                return fake;
            });
            dtraceBehavior = function () {
                return { createDTraceProvider: createSpy };
            };
        });

        it('creates a provider named restify', function () {
            const provider = loadFresh();
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            const provider = loadFresh();
            const calls = fake.addProbe.getCalls();
            assert.ok(calls.length > 0);
            const names = calls.map(function (c) {
                return c.args[0];
            });
            assert.ok(names.indexOf('route-start') !== -1);
            assert.ok(names.indexOf('handler-start') !== -1);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.ok(c.args.length > 1);
                assert.strictEqual(c.thisValue, fake);
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            calls.forEach(function (c) {
                assert.strictEqual(
                    provider._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            loadFresh();
            assert.ok(fake.enable.calledOnce);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                )
            );
        });

        it('attaches a working nextId function', function () {
            const provider = loadFresh();
            assert.strictEqual(typeof provider.nextId, 'function');
            const first = provider.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('does not re-initialise on a cached second require', function () {
            loadFresh();
            require('../lib/dtrace.js');
            assert.ok(createSpy.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });

        it('ids restart from 1 on a fresh module load', function () {
            const p1 = loadFresh();
            p1.nextId();
            p1.nextId();
            const p2 = loadFresh();
            assert.strictEqual(p2.nextId(), 1);
        });
    });
});
