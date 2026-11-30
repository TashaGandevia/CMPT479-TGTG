'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy()
        };
        var mod = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { mod: mod, provider: provider };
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
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('registers probes as objects with a fire function', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire();
                });
            });
        });

        it('stub methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('nextId returns increasing unique ids', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var mock;
        var provider;

        beforeEach(function () {
            mock = makeMockDtrace();
            provider = loadFresh(function () {
                return mock.mod;
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(mock.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                mock.mod.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var calls = mock.provider.addProbe.args;
            assert.ok(calls.length > 0);
            var names = calls.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
            names.forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
                assert.ok(calls[i].length >= 1);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.strictEqual(mock.provider.enable.callCount, 1);
                assert.ok(mock.provider.enable.calledAfter(
                    mock.provider.addProbe.lastCall));
            });

        it('attaches a working nextId', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('does not re-initialize on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(mock.mod.createDTraceProvider.callCount, 1);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });
    });
});
