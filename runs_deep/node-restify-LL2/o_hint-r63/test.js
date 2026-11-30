'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require(DTRACE_PATH);
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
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
            provider = freshLoad();
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('adds nextId that returns sequential increasing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var provider;
        var createStub;

        beforeEach(function () {
            var counter = 0;
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, id: ++counter, fire: sinon.spy() };
                }),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                fire: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshLoad();
        });

        it('creates a provider named restify and exports it', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probes returned by addProbe by name', function () {
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n, i) {
                var probe = provider._rstfy_probes[n];
                assert.strictEqual(probe.name, n);
                assert.strictEqual(
                    probe,
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once, after probes added', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fake.enable.calledOnce);
        });
    });
});
