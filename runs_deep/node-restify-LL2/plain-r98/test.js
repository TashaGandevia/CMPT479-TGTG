'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');
var EXPECTED_PROBES = [
    'route-start',
    'handler-start',
    'handler-done',
    'route-done'
];

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl();
            }
            return origLoad.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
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

        it('exports a no-op provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('registers all probes with fire functions', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            EXPECTED_PROBES.forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.ok(probe, name);
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('no-op methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var provider;

        beforeEach(function () {
            fake = makeFakeDtrace();
            provider = freshRequire(function () {
                return fake.dtrace;
            });
        });

        it('creates a provider named restify and returns it', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds every probe with its name as first argument', function () {
            var names = fake.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            EXPECTED_PROBES.forEach(function (name) {
                assert.ok(names.indexOf(name) !== -1, name);
            });
            assert.strictEqual(names.length, EXPECTED_PROBES.length);
            fake.provider.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.forEach(function (x) {
                    assert.strictEqual(typeof x, 'string');
                });
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            EXPECTED_PROBES.forEach(function (name) {
                assert.ok(provider._rstfy_probes[name]);
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshRequire(function () {
                throw new Error('missing');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });
    });
});
