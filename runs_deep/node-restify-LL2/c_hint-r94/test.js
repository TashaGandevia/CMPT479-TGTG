'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadWithDtraceProvider(behavior) {
    var originalLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return behavior();
        }
        return originalLoad.apply(this, arguments);
    });

    delete require.cache[DTRACE_PATH];
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the noop API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            created = {};
            fake = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                })
            };
            var dtrace = {
                createDTraceProvider: sinon.spy(function (name) {
                    created.name = name;
                    return fake;
                })
            };
            created.dtrace = dtrace;
            provider = loadWithDtraceProvider(function () {
                return dtrace;
            });
        });

        it('creates the "restify" provider and returns it', function () {
            assert.ok(created.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(created.name, 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe via addProbe with name first', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.args[0], names[i]);
                assert.ok(call.args.length > 1);
                assert.strictEqual(
                    provider._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.getCall(fake.addProbe.callCount - 1)
                )
            );
        });

        it('attaches nextId that increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on cached require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(created.dtrace.createDTraceProvider.calledOnce);
        });
    });
});
