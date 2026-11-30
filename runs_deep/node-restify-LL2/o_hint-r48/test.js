'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var lib = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { lib: lib, provider: provider };
    }

    afterEach(function () {
        if (Module._load !== originalLoad && Module._load.restore) {
            Module._load.restore();
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var fake;
        var exported;

        beforeEach(function () {
            fake = makeFakeDtrace();
            exported = freshRequire(function () {
                return fake.lib;
            });
        });

        it('creates a provider named restify and exports it', function () {
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.lib.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(exported, fake.provider);
        });

        it('adds each probe and records it in _rstfy_probes', function () {
            assert.ok(fake.provider.addProbe.callCount > 0);
            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(
                Object.keys(exported._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                assert.strictEqual(
                    exported._rstfy_probes[n],
                    fake.provider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that returns increasing ids', function () {
            assert.strictEqual(typeof exported.nextId, 'function');
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same object when required again (cached)', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, exported);
            assert.strictEqual(fake.lib.createDTraceProvider.callCount, 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var exported;

        beforeEach(function () {
            exported = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            assert.ok(exported);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof exported[m], 'function', m);
                }
            );
            assert.doesNotThrow(function () {
                exported.fire();
                exported.enable();
                exported.removeProbe();
                exported.disable();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with probes having fire()', function () {
            var keys = Object.keys(exported._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof exported._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('still provides nextId', function () {
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var exported = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof exported.addProbe, 'function');
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.ok(exported._rstfy_probes);
        });
    });
});
