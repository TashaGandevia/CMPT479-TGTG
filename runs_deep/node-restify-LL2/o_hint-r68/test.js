'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshRequire(loadStub) {
    delete require.cache[DTRACE_PATH];
    var original = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return loadStub.apply(this, arguments);
        }
        return original.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var fakeProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy(), name: 'probe' };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds probes and records them in _rstfy_probes', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.ok(provider._rstfy_probes);
            var names = fakeProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.ok(provider._rstfy_probes[n]);
                assert.strictEqual(provider._rstfy_probes[n].name, 'probe');
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('no-op addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probe objects', function () {
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('provides nextId that increments from 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the cached provider on second require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });
});
