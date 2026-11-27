'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeProvider();
            var create = sinon.stub().returns(fake);
            var result = freshRequire(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, fake);
        });

        it('adds every probe, stores them and enables the provider',
            function () {
            var fake = makeFakeProvider();
            var result = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
            names.forEach(function (n) {
                assert.ok(result._rstfy_probes[n]);
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
            assert.ok(fake.enable.calledOnce);
        });

        it('adds nextId which returns incrementing ids', function () {
            var fake = makeFakeProvider();
            var result = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = load();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function');
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var result = load();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('provides nextId', function () {
            var result = load();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated requires', function () {
            var first = freshRequire(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('does not re-initialise probes on repeated requires', function () {
            var fake = makeFakeProvider();
            var first = freshRequire(function () {
                return { createDTraceProvider: function () { return fake; } };
            });
            var count = fake.addProbe.callCount;
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.addProbe.callCount, count);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
