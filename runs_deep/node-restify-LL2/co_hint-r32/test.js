'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var origLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Loads a fresh copy of lib/dtrace.js, with 'dtrace-provider' replaced
    // by the given behaviour.
    function loadFresh(dtraceBehavior) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(this, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function throwing() {
        throw new Error('Cannot find module dtrace-provider');
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(throwing);
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns increasing ids', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createStub;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fake);
        });

        it('adds every probe with its name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort());
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
        });

        it('stores the probe returned by addProbe', function () {
            fake.addProbe.args.forEach(function (a, i) {
                var ret = fake.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[a[0]], ret);
            });
        });

        it('enables the provider exactly once', function () {
            assert.ok(fake.enable.calledOnce);
        });

        it('adds nextId to the provider', function () {
            var a = provider.nextId();
            assert.strictEqual(provider.nextId(), a + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(throwing);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-create probes on repeated require', function () {
            var createStub = sinon.stub().returns({
                addProbe: sinon.stub().returns({}),
                enable: sinon.spy()
            });
            var p1 = loadFresh(function () {
                return { createDTraceProvider: createStub };
            });
            var p2 = require(DTRACE_PATH);
            assert.strictEqual(p1, p2);
            assert.ok(createStub.calledOnce);
        });
    });
});
