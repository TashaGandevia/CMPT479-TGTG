'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var stub;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        stub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            stub.restore();
        }
    }

    function makeFake() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy() };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        var lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, lib: lib, probes: probes };
    }

    afterEach(function () {
        if (Module._load !== originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFake();
            var result = loadFresh(function () {
                return fake.lib;
            });
            assert.ok(fake.lib.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var fake = makeFake();
            var result = loadFresh(function () {
                return fake.lib;
            });
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(fake.probes.length, calls.length);
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                calls.map(function (a) { return a[0]; }).sort()
            );
            calls.forEach(function (a, i) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1, 'probe types passed after name');
                assert.strictEqual(result._rstfy_probes[a[0]], fake.probes[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var fake = makeFake();
            loadFresh(function () {
                return fake.lib;
            });
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a stub provider with no-op methods', function () {
            var p = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof p[m], 'function', m);
                }
            );
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers a probe object for every probe name', function () {
            var p = loadFallback();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns increasing ids starting at 1', function () {
            var p = loadFresh(function () {
                throw new Error('nope');
            });
            assert.strictEqual(typeof p.nextId, 'function');
            var a = p.nextId();
            var b = p.nextId();
            var c = p.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('is defined on the provider from dtrace-provider too', function () {
            var fake = makeFake();
            var p = loadFresh(function () {
                return fake.lib;
            });
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFake();
            var first = loadFresh(function () {
                return fake.lib;
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(fake.lib.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('creates a fresh provider after cache is cleared', function () {
            var a = loadFresh(function () {
                throw new Error('x');
            });
            var b = loadFresh(function () {
                throw new Error('x');
            });
            assert.notStrictEqual(a, b);
            assert.strictEqual(a.nextId(), 1);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
