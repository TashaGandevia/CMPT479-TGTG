'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtrace(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    describe('with a working dtrace-provider', function () {
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            stubDtrace(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = freshRequire();
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('registers every probe and stores them in _rstfy_probes',
        function () {
            var provider = freshRequire();
            var calls = fakeProvider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, calls.length);
            calls.forEach(function (c, i) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.ok(names.indexOf(c.args[0]) !== -1);
                assert.strictEqual(
                    provider._rstfy_probes[c.args[0]],
                    fakeProvider.addProbe.returnValues[i]
                );
                // remaining args are the probe argument types
                assert.ok(c.args.length > 1);
            });
        });

        it('enables the provider once, after adding probes', function () {
            freshRequire();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall ?
                    fakeProvider.addProbe : fakeProvider.addProbe));
        });

        it('adds a nextId function that increments from 1', function () {
            var provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(createSpy.callCount, 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtrace(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var provider = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            var provider = freshRequire();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides nextId that returns sequential ids', function () {
            var provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('is a singleton across requires', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('gives independent id counters for fresh module loads',
        function () {
            var a = freshRequire();
            a.nextId();
            a.nextId();
            var b = freshRequire();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
