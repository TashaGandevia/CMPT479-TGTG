'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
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
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            var result = loadFresh();

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            var fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            var result = loadFresh();

            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0, 'expected at least one probe');
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                c.args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });

            var names = calls.map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe objects returned by addProbe', function () {
            var fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            var result = loadFresh();

            Object.keys(result._rstfy_probes).forEach(function (name) {
                var probe = result._rstfy_probes[name];
                assert.strictEqual(probe.name, name);
                assert.strictEqual(typeof probe.fire, 'function');
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var fake = makeFakeDtrace();
                stubDtraceProvider(function () {
                    return fake.dtrace;
                });

                loadFresh();

                assert.strictEqual(fake.provider.enable.callCount, 1);
                assert.ok(
                    fake.provider.enable.calledAfter(
                        fake.provider.addProbe.lastCall
                    )
                );
            });

        it('adds a nextId function that increments sequentially', function () {
            var fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            var result = loadFresh();

            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var result = loadFresh();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (fn) {
                assert.strictEqual(typeof result[fn], 'function', fn);
            });
            assert.doesNotThrow(function () {
                result.fire();
                result.disable();
                result.removeProbe();
            });
        });

        it('populates _rstfy_probes with firable no-op probes', function () {
            var result = loadFresh();

            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = result._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadFresh();
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId starts at 1 and increments', function () {
            var result = loadFresh();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });

            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });
    });
});
