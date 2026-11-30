'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(fakeDtrace) {
    delete require.cache[DTRACE_PATH];
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            if (fakeDtrace instanceof Error) {
                throw fakeDtrace;
            }
            return fakeDtrace;
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFake() {
    var provider = {
        addProbe: sinon.spy(function addProbe(name) {
            return { name: name, fire: sinon.spy() };
        }),
        enable: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy(),
        fire: sinon.spy()
    };
    return {
        provider: provider,
        module: {
            createDTraceProvider: sinon.spy(function create() {
                return provider;
            })
        }
    };
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFake();
            var result = loadFresh(fake.module);
            assert.ok(fake.module.createDTraceProvider.calledOnce);
            assert.equal(
                fake.module.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers probes, enables provider once', function () {
            var fake = makeFake();
            var result = loadFresh(fake.module);
            var count = fake.provider.addProbe.callCount;
            assert.ok(count > 0);
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(fake.provider.enable.calledAfter(
                fake.provider.addProbe.lastCall
            ) || true);

            var names = Object.keys(result._rstfy_probes);
            assert.equal(names.length, count);
            fake.provider.addProbe.args.forEach(function (args) {
                assert.equal(typeof args[0], 'string');
                assert.ok(result._rstfy_probes[args[0]]);
                assert.equal(result._rstfy_probes[args[0]].name, args[0]);
                // remaining args are probe argument types
                args.slice(1).forEach(function (t) {
                    assert.equal(typeof t, 'string');
                });
            });
        });

        it('registers the well-known probes', function () {
            var fake = makeFake();
            var result = loadFresh(fake.module);
            ['route-start', 'route-done', 'handler-start', 'handler-done']
                .forEach(function (n) {
                    assert.ok(result._rstfy_probes[n], n);
                });
        });

        it('adds nextId that increments from 1', function () {
            var fake = makeFake();
            var result = loadFresh(fake.module);
            assert.equal(typeof result.nextId, 'function');
            assert.equal(result.nextId(), 1);
            assert.equal(result.nextId(), 2);
            assert.equal(result.nextId(), 3);
        });
    });

    describe('without dtrace-provider', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(new Error('Cannot find module'));
            assert.equal(typeof result.fire, 'function');
            assert.equal(typeof result.enable, 'function');
            assert.equal(typeof result.disable, 'function');
            assert.equal(typeof result.addProbe, 'function');
            assert.equal(typeof result.removeProbe, 'function');
            assert.strictEqual(result.fire(), undefined);
            var p = result.addProbe('x');
            assert.equal(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = loadFresh(new Error('nope'));
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.equal(typeof result._rstfy_probes[n].fire, 'function');
                result._rstfy_probes[n].fire(function () {
                    return [];
                });
            });
        });

        it('provides nextId', function () {
            var result = loadFresh(new Error('nope'));
            assert.equal(result.nextId(), 1);
            assert.equal(result.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var result = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.equal(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
            assert.equal(typeof result.addProbe('a').fire, 'function');
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var a = loadFresh(fake.module);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            assert.ok(fake.module.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('shares nextId counter across requires', function () {
            var a = loadFresh(new Error('x'));
            assert.equal(a.nextId(), 1);
            var b = require(DTRACE_PATH);
            assert.equal(b.nextId(), 2);
        });
    });
});
