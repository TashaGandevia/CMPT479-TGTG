'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require(DTRACE_PATH);
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function mockDtrace(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            mockDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a stub provider with the expected API', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with a fire function', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire(function () {});
                });
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            mockDtrace(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            var provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);

            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1, 'probe types are passed');
                assert.strictEqual(
                    provider._rstfy_probes[args[0]].name,
                    args[0]
                );
            });
        });

        it('enables the provider exactly once', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('enables after all probes were added', function () {
            freshRequire();
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('adds nextId which yields increasing ids starting at 1', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            var a = freshRequire();
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.ok(createStub.calledOnce);
        });

        it('re-initializes when the module cache is cleared', function () {
            var a = freshRequire();
            a.nextId();
            a.nextId();
            var b = freshRequire();
            assert.strictEqual(createStub.callCount, 2);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
