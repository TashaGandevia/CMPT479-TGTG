'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var sandbox;
    var origLoad;

    function freshLoad(dtraceStub) {
        delete require.cache[DTRACE_PATH];
        origLoad = Module._load;
        sandbox.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceStub instanceof Error) {
                    throw dtraceStub;
                }
                return dtraceStub;
            }
            return origLoad.apply(Module, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load.restore();
        }
    }

    beforeEach(function () {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
    });

    afterEach(function () {
        sandbox.restore();
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshLoad(new Error('Cannot find module'));
        });

        it('exports a no-op fallback provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.disable();
                provider.removeProbe();
            });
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

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var dtraceStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            dtraceStub = {
                createDTraceProvider: sinon.stub().returns(fake)
            };
            provider = freshLoad(dtraceStub);
        });

        it('creates a provider named restify', function () {
            assert.ok(dtraceStub.createDTraceProvider.calledOnce);
            assert.ok(dtraceStub.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as the first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1, 'probe args follow the name');
            });
        });

        it('stores the returned probes by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].probeName, n);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fake.enable.calledOnce);
                assert.ok(
                    fake.enable.calledAfter(
                        fake.addProbe.lastCall.spyCall || fake.addProbe
                    )
                );
            });

        it('attaches nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(new Error('no dtrace'));
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
