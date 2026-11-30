'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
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
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a no-op provider with the expected API', function () {
            var p = freshRequire();
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('registers probes into _rstfy_probes with fire functions', function () {
            var p = freshRequire();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            assert.ok(names.indexOf('route-start') !== -1);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire, 'function');
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = freshRequire();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('nextId returns incrementing ids starting from 1', function () {
            var p = freshRequire();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('returns the same provider on repeated requires (cached)', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('each fresh load gets its own id counter', function () {
            var a = freshRequire();
            a.nextId();
            a.nextId();
            var b = freshRequire();
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var createStub;

        beforeEach(function () {
            provider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(provider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named restify', function () {
            var p = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(p, provider);
        });

        it('adds each probe with its name as first argument and stores it', function () {
            var p = freshRequire();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(provider.addProbe.callCount, names.length);

            provider.addProbe.args.forEach(function (args) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                // remaining args are probe argument types
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                assert.strictEqual(p._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider once, after adding probes', function () {
            freshRequire();
            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(provider.addProbe));
        });

        it('adds nextId to the provider', function () {
            var p = freshRequire();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });

        it('does not re-create provider when required again', function () {
            freshRequire();
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
        });
    });
});
