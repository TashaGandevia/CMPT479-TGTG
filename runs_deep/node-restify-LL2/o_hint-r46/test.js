'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(dtraceProviderImpl) {
    delete require.cache[DTRACE_PATH];
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderImpl();
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeProvider() {
    var probes = [];
    var provider = {
        addProbe: sinon.spy(function addProbe() {
            var p = { fire: sinon.spy(), name: arguments[0] };
            probes.push(p);
            return p;
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        fire: sinon.spy()
    };
    return { provider: provider, probes: probes };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeProvider();
            var create = sinon.spy(function () {
                return fake.provider;
            });
            var result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake.provider);
        });

        it('adds a probe for each PROBE, with name as first argument',
        function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake.provider;
                    }
                };
            });

            assert.ok(fake.provider.addProbe.callCount > 0);
            var names = fake.provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );

            names.forEach(function (n, i) {
                assert.strictEqual(result._rstfy_probes[n],
                    fake.probes[i]);
            });
        });

        it('calls addProbe with provider as `this`', function () {
            var fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake.provider;
                    }
                };
            });
            fake.provider.addProbe.thisValues.forEach(function (t) {
                assert.strictEqual(t, fake.provider);
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake.provider;
                    }
                };
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall));
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            result = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.disable(), undefined);
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing integers starting at 1',
        function () {
            var result = loadFresh(function () {
                throw new Error('nope');
            });
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('is also attached to a real/mocked provider', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake.provider;
                    }
                };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-add probes on cached require', function () {
            var fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake.provider;
                    }
                };
            });
            var count = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
