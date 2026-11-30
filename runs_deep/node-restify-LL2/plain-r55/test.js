'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad;

    function stubDtraceProvider(impl) {
        origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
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
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a no-op provider with the expected API', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof provider[name], 'function', name);
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.ok(probe, n);
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('no-op methods do not throw and return undefined', function () {
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId returns increasing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe by name and stores it', function () {
            var provider = freshRequire();
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('enables the provider once, after probes are added', function () {
            freshRequire();
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.enable));
            assert.ok(fake.addProbe.lastCall.calledBefore(
                fake.enable.firstCall));
        });

        it('attaches nextId that increments', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });

        it('does not re-create the provider on repeated require', function () {
            freshRequire();
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
        });
    });
});
