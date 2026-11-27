'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;
    var mode;
    var mockDtrace;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require(DTRACE_PATH);
    }

    beforeEach(function () {
        mode = 'throw';
        mockDtrace = null;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (mode === 'throw') {
                    throw new Error('dtrace-provider not available');
                }
                return mockDtrace;
            }
            return originalLoad.apply(this, arguments);
        });
    });

    afterEach(function () {
        loadStub.restore();
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = freshRequire();

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes with fire functions', function () {
            var provider = freshRequire();
            var probes = provider._rstfy_probes;

            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire();
                });
            });
        });

        it('addProbe on fallback returns object with fire', function () {
            var provider = freshRequire();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var created;
        var addProbeStub;
        var enableStub;

        beforeEach(function () {
            mode = 'ok';
            var counter = 0;
            addProbeStub = sinon.spy(function (name) {
                return { name: name, id: ++counter, fire: function () {} };
            });
            enableStub = sinon.spy();
            created = {
                addProbe: addProbeStub,
                enable: enableStub,
                fire: function () {}
            };
            mockDtrace = {
                createDTraceProvider: sinon.stub().returns(created)
            };
        });

        it('creates provider named restify', function () {
            var provider = freshRequire();
            assert.strictEqual(provider, created);
            assert.ok(mockDtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                mockDtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('adds each probe with its name first and stores result', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            assert.strictEqual(addProbeStub.callCount, names.length);

            addProbeStub.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(call.thisValue, created);
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider once after adding probes', function () {
            freshRequire();
            assert.ok(enableStub.calledOnce);
            assert.ok(enableStub.calledAfter(addProbeStub.lastCall.proxy ?
                addProbeStub : addProbeStub));
        });

        it('adds nextId to provider', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = freshRequire();
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 2);
        });
    });
});
