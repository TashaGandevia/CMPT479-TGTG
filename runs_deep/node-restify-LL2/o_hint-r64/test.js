'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');
var originalLoad = Module._load;

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior();
        }
        return originalLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = originalLoad;
    }
}

function makeFakeDtrace() {
    var probes = [];
    var provider = {
        addProbe: sinon.spy(function (name) {
            var probe = { name: name, fire: sinon.spy() };
            probes.push(probe);
            return probe;
        }),
        enable: sinon.spy(),
        fire: sinon.spy(),
        disable: sinon.spy(),
        removeProbe: sinon.spy()
    };
    var dtrace = {
        createDTraceProvider: sinon.spy(function () {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider, probes: probes };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('registers every probe, storing it in _rstfy_probes', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.addProbe.callCount > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.provider.addProbe.callCount);
            fake.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(
                    provider._rstfy_probes[args[0]],
                    fake.probes[i]
                );
            });
        });

        it('passes probe argument types after the probe name', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            fake.provider.addProbe.args.forEach(function (args) {
                assert.ok(args.length >= 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider after adding all probes', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function returning incrementing ids', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var provider = loadFresh(failing);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var provider = loadFresh(failing);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('still populates _rstfy_probes with fireable probes', function () {
            var provider = loadFresh(failing);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('still provides nextId', function () {
            var provider = loadFresh(failing);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var provider = loadFresh(function () {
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

    describe('caching', function () {
        it('returns the same provider object on repeated require', function () {
            delete require.cache[DTRACE_PATH];
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
            var id1 = a.nextId();
            var id2 = b.nextId();
            assert.strictEqual(id2, id1 + 1);
        });
    });
});
