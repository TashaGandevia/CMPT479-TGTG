'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

function mockDtraceProvider(impl) {
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            return impl();
        }
        return originalLoad.apply(this, arguments);
    };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        var fake;
        var createStub;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            var provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe with name as first arg, then arg types',
            function () {
            var provider = freshRequire();
            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);

            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probe returned by addProbe in _rstfy_probes',
            function () {
            var provider = freshRequire();
            fake.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(provider._rstfy_probes[name],
                    fake.addProbe.returnValues[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            freshRequire();
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.enable));
            assert.ok(fake.addProbe.lastCall.calledBefore(
                fake.enable.firstCall));
        });

        it('returns the same provider on repeated require', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.ok(createStub.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
            var provider = freshRequire();
            var p = provider.addProbe('x', 'char *');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('nextId', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('no dtrace');
            });
        });

        it('returns sequential ids starting at 1', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('shares the counter across calls on the singleton', function () {
            var provider = freshRequire();
            var first = provider.nextId();
            var second = require('../lib/dtrace.js').nextId();
            assert.strictEqual(second, first + 1);
        });

        it('restarts the counter on a fresh module load', function () {
            var p1 = freshRequire();
            p1.nextId();
            p1.nextId();
            var p2 = freshRequire();
            assert.notStrictEqual(p1, p2);
            assert.strictEqual(p2.nextId(), 1);
        });
    });
});
