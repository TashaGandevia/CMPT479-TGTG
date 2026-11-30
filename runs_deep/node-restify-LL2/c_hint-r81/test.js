'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour(request);
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
        }
    }

    function makeFakeDtrace() {
        var fakeProvider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), id: Math.random() };
            }),
            enable: sinon.spy()
        };
        var fakeDtrace = {
            createDTraceProvider: sinon.spy(function () {
                return fakeProvider;
            })
        };
        return { dtrace: fakeDtrace, provider: fakeProvider };
    }

    afterEach(function () {
        if (loadStub && loadStub.restore && !loadStub.restore.restored) {
            try {
                loadStub.restore();
            } catch (e) {
                // already restored
            }
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds every probe, stores them and enables the provider once',
        function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });

            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            names.forEach(function (name, i) {
                var call = fake.provider.addProbe.getCall(i);
                assert.strictEqual(call.args[0], name);
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
            });

            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('adds nextId to the provider', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function failing() {
            throw new Error('Cannot find module dtrace-provider');
        }

        it('falls back to a no-op provider', function () {
            var provider = freshRequire(failing);

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var provider = freshRequire(failing);
            var probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers a probe object for each probe name', function () {
            var provider = freshRequire(failing);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });
    });

    describe('nextId', function () {
        it('returns increasing ids starting at 1', function () {
            var provider = freshRequire(function () {
                throw new Error('nope');
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('keeps independent counters across fresh module loads',
        function () {
            var p1 = freshRequire(function () {
                throw new Error('nope');
            });
            p1.nextId();
            p1.nextId();
            var p2 = freshRequire(function () {
                throw new Error('nope');
            });
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on subsequent requires', function () {
            var fake = makeFakeDtrace();
            var first = freshRequire(function () {
                return fake.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
