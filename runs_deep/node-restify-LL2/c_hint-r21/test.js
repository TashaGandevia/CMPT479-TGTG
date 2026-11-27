'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
    });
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
                fire: function () {}
            };
            createStub = sinon.stub().returns(fake);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds every probe and stores them in _rstfy_probes', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var keys = Object.keys(provider._rstfy_probes);
            assert.strictEqual(keys.length, fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                var stored = provider._rstfy_probes[args[0]];
                assert.ok(stored);
                assert.strictEqual(stored.probeName, args[0]);
            });
        });

        it('enables the provider once, after probes were added', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same cached provider on subsequent requires',
            function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
            assert.strictEqual(createStub.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('registers probes with fire functions', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
                assert.strictEqual(provider._rstfy_probes[k].fire(),
                    undefined);
            });
        });

        it('provides a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same object when required again', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
