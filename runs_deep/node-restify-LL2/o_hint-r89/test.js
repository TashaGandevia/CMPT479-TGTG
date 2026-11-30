'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function clearCache() {
    delete require.cache[DTRACE_PATH];
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    beforeEach(function () {
        clearCache();
    });

    afterEach(function () {
        Module._load = originalLoad;
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = require('../lib/dtrace.js');
        });

        it('exports a fallback no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns increasing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });

        it('creates a fresh provider with reset ids after cache clear',
            function () {
                provider.nextId();
                provider.nextId();
                clearCache();
                var again = require('../lib/dtrace.js');
                assert.notStrictEqual(again, provider);
                assert.strictEqual(again.nextId(), 1);
            });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                fire: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = require('../lib/dtrace.js');
        });

        it('creates a provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                names.length
            );
        });

        it('passes probe argument types after the name', function () {
            fake.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
            });
        });

        it('stores returned probes keyed by name', function () {
            fake.addProbe.args.forEach(function (a, i) {
                var result = fake.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[a[0]], result);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fake.enable.calledOnce);
                assert.ok(fake.enable.calledAfter(fake.addProbe));
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on a second require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
