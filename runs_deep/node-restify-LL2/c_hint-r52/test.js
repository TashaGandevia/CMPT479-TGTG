'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load');
        loadStub.callsFake(function (request, parent, isMain) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.call(Module, request, parent, isMain);
        });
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
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers every probe in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds nextId which returns increasing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {},
                disable: function () {},
                removeProbe: function () {}
            };
            created = sinon.spy(function () {
                return fake;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: created };
            });
            provider = freshRequire();
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(created.callCount, 1);
            assert.strictEqual(created.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
            });
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('attaches nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('static caching', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('missing');
            });
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            var id = a.nextId();
            assert.strictEqual(b.nextId(), id + 1);
        });

        it('builds a new provider after the module cache is cleared', function () {
            stubDtraceProvider(function () {
                throw new Error('missing');
            });
            var a = freshRequire();
            var b = freshRequire();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
