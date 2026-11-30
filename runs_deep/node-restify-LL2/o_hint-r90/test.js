'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fakeLoader) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return fakeLoader();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
        delete require.cache[DTRACE_PATH];
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        sinon.restore();
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('registers probes, each with a fire function', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function', n);
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('includes the standard restify probes', function () {
            ['route-start', 'route-done', 'handler-start', 'handler-done'].forEach(
                function (n) {
                    assert.ok(provider._rstfy_probes[n], n);
                }
            );
        });

        it('adds a nextId function returning sequential ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });

        it('starts ids at 1 on a fresh load', function () {
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = fakeProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                names.slice().sort(),
                Object.keys(provider._rstfy_probes).sort()
            );
            fakeProvider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1, 'probe types passed after name');
            });
        });

        it('stores the probes returned by addProbe', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('enables after probes are added', function () {
            assert.ok(fakeProvider.enable.calledAfter(fakeProvider.addProbe));
        });

        it('attaches nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            delete require.cache[DTRACE_PATH];
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(typeof a.nextId, 'function');
        });
    });
});
