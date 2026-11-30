'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad(dtraceProviderImpl) {
    delete require.cache[DTRACE_PATH];
    var originalLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            if (dtraceProviderImpl instanceof Error) {
                throw dtraceProviderImpl;
            }
            return dtraceProviderImpl;
        }
        return originalLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

function makeMockProvider() {
    var provider = {
        addProbeCalls: [],
        enable: sinon.spy(),
        addProbe: sinon.spy(function addProbe() {
            var probe = { fire: sinon.spy() };
            provider.addProbeCalls.push({
                args: Array.prototype.slice.call(arguments),
                probe: probe
            });
            return probe;
        })
    };
    return provider;
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(new Error('Cannot find module'));
        });

        it('exports a fallback no-op provider', function () {
            assert.ok(provider);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds nextId which returns sequential ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var dtraceModule;
        var provider;

        beforeEach(function () {
            mock = makeMockProvider();
            dtraceModule = {
                createDTraceProvider: sinon.spy(function () {
                    return mock;
                })
            };
            provider = freshLoad(dtraceModule);
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(dtraceModule.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                dtraceModule.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('exports the created provider', function () {
            assert.strictEqual(provider, mock);
        });

        it('registers every probe with its name as first argument', function () {
            assert.ok(mock.addProbeCalls.length > 0);
            var names = mock.addProbeCalls.map(function (c) {
                return c.args[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('passes argument type strings after the probe name', function () {
            mock.addProbeCalls.forEach(function (c) {
                assert.ok(c.args.length > 1);
                c.args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            mock.addProbeCalls.forEach(function (c) {
                assert.strictEqual(provider._rstfy_probes[c.args[0]], c.probe);
            });
        });

        it('enables the provider exactly once, after probes are added', function () {
            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(mock.enable.calledAfter(mock.addProbe));
        });

        it('adds nextId that increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = freshLoad({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(new Error('none'));
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
