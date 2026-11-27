'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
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
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            var p = freshLoad();
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('registers probes with fire functions', function () {
            var p = freshLoad();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
                // should not throw
                p._rstfy_probes[n].fire(function () {});
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = freshLoad();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });
    });

    describe('when dtrace-provider is available', function () {
        var created;
        var provider;
        var dtraceMock;

        beforeEach(function () {
            provider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            dtraceMock = {
                createDTraceProvider: sinon.spy(function () {
                    return provider;
                })
            };
            created = dtraceMock;
            stubDtraceProvider(function () {
                return dtraceMock;
            });
        });

        it('creates a provider named restify and returns it', function () {
            var p = freshLoad();
            assert.ok(created.createDTraceProvider.calledOnce);
            assert.ok(created.createDTraceProvider.calledWith('restify'));
            assert.strictEqual(p, provider);
        });

        it('adds each probe with its name as first argument', function () {
            var p = freshLoad();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(provider.addProbe.callCount, names.length);
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1, 'probe types are passed');
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            var p = freshLoad();
            Object.keys(p._rstfy_probes).forEach(function (n) {
                assert.strictEqual(p._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider once, after probes are added', function () {
            freshLoad();
            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(provider.addProbe));
        });

        it('adds nextId which yields incrementing ids from 1', function () {
            var p = freshLoad();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('missing');
            });
            var a = freshLoad();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('keeps id counter separate per fresh module load', function () {
            stubDtraceProvider(function () {
                throw new Error('missing');
            });
            var a = freshLoad();
            a.nextId();
            a.nextId();
            var b = freshLoad();
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
