'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    function freshLoad(fakeDtrace, shouldThrow) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (shouldThrow) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtrace;
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFake() {
        var calls = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var probe = {
                    fire: sinon.spy(),
                    args: Array.prototype.slice.call(arguments)
                };
                calls.push(probe);
                return probe;
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: calls };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the provider named "restify" and returns it', function () {
            var fake = makeFake();
            var result = freshLoad(fake.dtrace, false);

            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            var fake = makeFake();
            var result = freshLoad(fake.dtrace, false);

            assert.ok(fake.provider.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                fake.provider.addProbe.callCount
            );

            fake.probes.forEach(function (probe) {
                var name = probe.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(result._rstfy_probes[name], probe);
                // remaining args are the probe argument types
                probe.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            var fake = makeFake();
            freshLoad(fake.dtrace, false);

            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns incrementing ids', function () {
            var fake = makeFake();
            var result = freshLoad(fake.dtrace, false);

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var first = freshLoad(fake.dtrace, false);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            var result = freshLoad(null, true);

            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');

            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('addProbe on the fallback returns an object with a no-op fire', function () {
            var result = freshLoad(null, true);
            var probe = result.addProbe('x', 'int');

            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with fallback probes', function () {
            var result = freshLoad(null, true);

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId on the fallback provider', function () {
            var result = freshLoad(null, true);

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            var dtrace = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            var result = freshLoad(dtrace, false);

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });
});
