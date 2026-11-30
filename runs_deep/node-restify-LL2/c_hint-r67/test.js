'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        if (loadStub) {
            loadStub.restore();
        }
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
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
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('should export a no-op fallback provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('should return probes with a fire function from addProbe', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('should register probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('should provide nextId that increments from 1', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = freshRequire(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('should create a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('should add every probe with its name first and enable once',
            function () {
                assert.ok(fake.addProbe.callCount > 0);
                assert.ok(fake.enable.calledOnce);
                var names = fake.addProbe.args.map(function (a) {
                    assert.strictEqual(typeof a[0], 'string');
                    return a[0];
                });
                assert.deepStrictEqual(
                    Object.keys(provider._rstfy_probes).sort(),
                    names.slice().sort());
                names.forEach(function (n) {
                    assert.strictEqual(provider._rstfy_probes[n].name, n);
                });
            });

        it('should call enable after all probes are added', function () {
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall ? fake.addProbe : fake.addProbe));
        });

        it('should add nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });
    });

    describe('caching', function () {
        it('should return the same provider on repeated require', function () {
            var a = freshRequire(function () {
                throw new Error('nope');
            });
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('should create a new provider after cache is cleared', function () {
            var a = freshRequire(function () {
                throw new Error('nope');
            });
            var b = freshRequire(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(a, b);
            // ID counter is per module instance
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
