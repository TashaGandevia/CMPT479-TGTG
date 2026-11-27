'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalCacheEntry;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        var origLoad = loadStub
            ? loadStub.wrappedMethod
            : Module._load;
        if (loadStub) {
            loadStub.restore();
        }
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (originalCacheEntry) {
            require.cache[DTRACE_PATH] = originalCacheEntry;
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.fire(), undefined);
        });

        it('fallback addProbe returns a probe with fire()', function () {
            var p = provider.addProbe('x', 'char *');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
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

        it('nextId returns incrementing integers starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createStub;

        beforeEach(function () {
            mock = {
                addProbe: sinon.spy(function (name) {
                    return { probeName: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(mock);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mock.addProbe.callCount > 0);
            mock.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.ok(mock.addProbe.alwaysCalledOn(mock));
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            var names = mock.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].probeName, n);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            assert.strictEqual(mock.enable.callCount, 1);
            assert.ok(
                mock.enable.calledAfter(
                    mock.addProbe.lastCall
                        ? mock.addProbe
                        : mock.enable
                )
            );
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same cached provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(createStub.callCount, 1);
        });
    });
});
