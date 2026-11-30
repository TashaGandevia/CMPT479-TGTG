'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad(dtraceProviderImpl) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderImpl();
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

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createStub;

        beforeEach(function () {
            mock = {
                addProbe: sinon.spy(function addProbe(name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {},
                removeProbe: function () {},
                disable: function () {}
            };
            createStub = sinon.stub().returns(mock);
            provider = freshLoad(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name as the first argument', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(mock.addProbe.callCount, keys.length);
            mock.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(keys.indexOf(args[0]) !== -1);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(mock.enable.calledOnce);
                assert.ok(mock.enable.calledAfter(
                    mock.addProbe.lastCall.args ?
                        mock.addProbe : mock.addProbe));
            });

        it('adds nextId which increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on second require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
