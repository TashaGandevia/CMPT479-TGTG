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

    describe('with a working dtrace-provider', function () {
        var provider;
        var createStub;
        var probes;

        beforeEach(function () {
            probes = [];
            provider = {
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(provider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            loadFresh();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
        });

        it('exports the created provider', function () {
            var exported = loadFresh();
            assert.strictEqual(exported, provider);
        });

        it('registers probes and stores them in _rstfy_probes', function () {
            var exported = loadFresh();
            assert.ok(provider.addProbe.callCount > 0);
            assert.strictEqual(typeof exported._rstfy_probes, 'object');

            var names = provider.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (name, i) {
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(exported._rstfy_probes[name], probes[i]);
            });
            assert.strictEqual(
                Object.keys(exported._rstfy_probes).length,
                names.length
            );
        });

        it('passes probe argument types after the probe name', function () {
            loadFresh();
            provider.addProbe.args.forEach(function (a) {
                assert.ok(a.length >= 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('calls enable once, after all probes are added', function () {
            loadFresh();
            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(
                provider.enable.calledAfter(
                    provider.addProbe.lastCall
                        ? provider.addProbe
                        : provider.enable
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            var exported = loadFresh();
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
            assert.strictEqual(exported.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(provider.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var exported;
            assert.doesNotThrow(function () {
                exported = loadFresh();
            });
            assert.strictEqual(typeof exported.fire, 'function');
            assert.strictEqual(typeof exported.enable, 'function');
            assert.strictEqual(typeof exported.addProbe, 'function');
            assert.strictEqual(typeof exported.removeProbe, 'function');
            assert.strictEqual(typeof exported.disable, 'function');
        });

        it('fallback addProbe returns an object with fire', function () {
            var exported = loadFresh();
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            var exported = loadFresh();
            var keys = Object.keys(exported._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof exported._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('still provides nextId', function () {
            var exported = loadFresh();
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });

        it('is a singleton across requires', function () {
            var first = loadFresh();
            assert.strictEqual(require('../lib/dtrace.js'), first);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var exported = loadFresh();
            assert.strictEqual(typeof exported.addProbe, 'function');
            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(exported.nextId(), 1);
        });
    });
});
