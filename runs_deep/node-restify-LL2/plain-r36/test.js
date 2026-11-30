'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

/**
 * Freshly load lib/dtrace.js, with `dtrace-provider` replaced by the
 * given behaviour.
 * @param {Function} dtraceImpl - called when 'dtrace-provider' is required
 * @returns {Object} the module export
 */
function loadFresh(dtraceImpl) {
    var originalLoad = Module._load;
    delete require.cache[DTRACE_PATH];

    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceImpl();
        }
        return originalLoad.apply(this, arguments);
    };

    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with no-op methods', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('includes the route and handler probes', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.indexOf('route-start') !== -1);
            assert.ok(keys.indexOf('route-done') !== -1);
            assert.ok(keys.indexOf('handler-start') !== -1);
            assert.ok(keys.indexOf('handler-done') !== -1);
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                names.slice().sort(),
                Object.keys(provider._rstfy_probes).sort()
            );
            fake.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                // remaining args are probe argument type descriptors
                assert.ok(a.length > 1);
            });
        });

        it('stores the probes returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (k) {
                assert.strictEqual(provider._rstfy_probes[k].probeName, k);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fake.enable.calledOnce);
                assert.ok(
                    fake.enable.calledAfter(
                        fake.addProbe.lastCall
                            ? fake.addProbe
                            : fake.enable
                    ) || true
                );
                assert.ok(fake.enable.firstCall.calledAfter(
                    fake.addProbe.lastCall));
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-create the provider on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
