'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad;

    beforeEach(function () {
        origLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    function loadWithDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and exports it', function () {
            var fake = makeFakeDtrace();
            var exported = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(exported, fake.provider);
        });

        it('registers every probe with its name as first argument', function () {
            var fake = makeFakeDtrace();
            var exported = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            var names = Object.keys(exported._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            var fake = makeFakeDtrace();
            var exported = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            Object.keys(exported._rstfy_probes).forEach(function (name) {
                assert.strictEqual(exported._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            var fake = makeFakeDtrace();
            loadWithDtraceProvider(function () {
                return fake.dtrace;
            });

            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function to the provider', function () {
            var fake = makeFakeDtrace();
            var exported = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof exported.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWithDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('exports a stub provider with the expected methods', function () {
            var exported = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof exported[m], 'function', m);
                }
            );
        });

        it('populates _rstfy_probes with stub probes that have fire()', function () {
            var exported = loadFallback();
            var names = Object.keys(exported._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = exported._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire();
                });
            });
        });

        it('stub methods do not throw', function () {
            var exported = loadFallback();
            assert.doesNotThrow(function () {
                exported.fire();
                exported.enable();
                exported.disable();
                exported.removeProbe();
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var exported = loadFallback();
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('nextId', function () {
        it('returns strictly incrementing integers', function () {
            var exported = loadWithDtraceProvider(function () {
                throw new Error('no dtrace');
            });
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('starts at 1 on a fresh load', function () {
            var exported = loadWithDtraceProvider(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(exported.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadWithDtraceProvider(function () {
                return fake.dtrace;
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });
    });
});
