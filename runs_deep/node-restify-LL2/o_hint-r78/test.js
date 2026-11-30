'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require(DTRACE_PATH);
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    function mockDtraceProvider(behavior) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behavior();
            }
            return origLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            var provider = freshLoad();

            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            mockDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = freshLoad();
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers every probe in _rstfy_probes with a fire function',
            function () {
            mockDtraceProvider(function () {
                throw new Error('nope');
            });
            var provider = freshLoad();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire();
                });
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var calls;

        beforeEach(function () {
            calls = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    var probe = {
                        name: arguments[0],
                        fire: sinon.spy()
                    };
                    calls.push({args: Array.prototype.slice.call(arguments),
                        probe: probe});
                    return probe;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            mockDtraceProvider(function () {
                return {createDTraceProvider: createStub};
            });
        });

        it('creates a provider named "restify" and returns it', function () {
            var provider = freshLoad();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with name first and enables the provider once',
            function () {
            var provider = freshLoad();

            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
            var names = calls.map(function (c) { return c.args[0]; });
            assert.strictEqual(new Set(names).size, names.length);
            assert.ok(provider.enable.calledOnce);
            // enable called after all probes added
            assert.ok(provider.enable.calledAfter(
                fakeProvider.addProbe.lastCall));
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var provider = freshLoad();
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes).sort(),
                calls.map(function (c) { return c.args[0]; }).sort());
            calls.forEach(function (c) {
                assert.strictEqual(provider._rstfy_probes[c.args[0]], c.probe);
            });
        });

        it('does not re-initialize on repeated require (cached)', function () {
            var first = freshLoad();
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
            assert.ok(first.enable.calledOnce);
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing integers starting at 1', function () {
            mockDtraceProvider(function () {
                throw new Error('nope');
            });
            var provider = freshLoad();
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();

            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('keeps ids within the unsigned 32-bit range', function () {
            mockDtraceProvider(function () {
                throw new Error('nope');
            });
            var provider = freshLoad();
            var id = provider.nextId();
            assert.ok(id >= 1 && id < Math.pow(2, 32));
        });
    });
});
