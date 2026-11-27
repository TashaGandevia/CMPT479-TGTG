'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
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
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.stub().callsFake(function (name) {
                    return { probeName: name };
                }),
                enable: sinon.stub()
            };
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the "restify" provider once', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('returns the created provider', function () {
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var keys = Object.keys(provider._rstfy_probes);
            assert.strictEqual(fake.addProbe.callCount, keys.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(keys.indexOf(args[0]) !== -1);
                // remaining args are probe argument types
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (k) {
                assert.deepStrictEqual(provider._rstfy_probes[k], {
                    probeName: k
                });
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                )
            );
        });

        it('adds nextId which yields increasing ids', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });

        it('does not re-enable or re-add probes on second require', function () {
            var fake = {
                addProbe: sinon.stub().returns({}),
                enable: sinon.stub()
            };
            loadFresh(function () {
                return { createDTraceProvider: sinon.stub().returns(fake) };
            });
            var adds = fake.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.addProbe.callCount, adds);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
