'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var dtraceProviderBehavior;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        dtraceProviderBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior.apply(this, arguments);
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify"', function () {
            var provider = makeFakeProvider();
            var create = sinon.stub().returns(provider);
            dtraceProviderBehavior = function () {
                return { createDTraceProvider: create };
            };

            var result = loadFresh();

            assert.strictEqual(result, provider);
            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var provider = makeFakeProvider();
            dtraceProviderBehavior = function () {
                return { createDTraceProvider: function () {
                    return provider;
                } };
            };

            var result = loadFresh();

            assert.ok(provider.addProbe.callCount > 0);
            var names = provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(result._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n],
                    provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider exactly once after adding probes',
            function () {
            var provider = makeFakeProvider();
            dtraceProviderBehavior = function () {
                return { createDTraceProvider: function () {
                    return provider;
                } };
            };

            loadFresh();

            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(provider.addProbe));
        });

        it('falls back to a stub if createDTraceProvider throws', function () {
            dtraceProviderBehavior = function () {
                return { createDTraceProvider: function () {
                    throw new Error('boom');
                } };
            };

            var result = loadFresh();

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            dtraceProviderBehavior = function () {
                throw new Error('Cannot find module');
            };
        });

        it('exports a no-op provider with the expected interface',
            function () {
            var result = loadFresh();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof result[m], 'function', m);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            var result = loadFresh();
            var keys = Object.keys(result._rstfy_probes);

            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[k].fire(function () {});
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var result = loadFresh();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });
    });

    describe('nextId', function () {
        beforeEach(function () {
            dtraceProviderBehavior = function () {
                throw new Error('nope');
            };
        });

        it('starts at 1 and increments by one', function () {
            var result = loadFresh();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('keeps independent counters per fresh load', function () {
            var a = loadFresh();
            a.nextId();
            a.nextId();
            var b = loadFresh();
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            dtraceProviderBehavior = function () {
                throw new Error('nope');
            };
            var a = loadFresh();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });
    });
});
