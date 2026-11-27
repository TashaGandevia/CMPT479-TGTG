'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require(DTRACE_PATH);
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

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
            return origLoad.apply(this, arguments);
        });
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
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
        return { provider: provider, dtrace: dtrace };
    }

    describe('with a working dtrace-provider', function () {
        var fake;
        var result;

        beforeEach(function () {
            fake = makeFakeProvider();
            stubDtraceProvider(function () {
                return fake.dtrace;
            });
            result = freshRequire();
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe with its name as first argument',
        function () {
            var calls = fake.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
            });
            var names = calls.map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe in _rstfy_probes',
        function () {
            fake.provider.addProbe.getCalls().forEach(function (c) {
                assert.strictEqual(
                    result._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            assert.strictEqual(fake.provider.enable.callCount, 1);
            var lastAdd = fake.provider.addProbe.lastCall;
            assert.ok(fake.provider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function that returns incrementing ids',
        function () {
            assert.strictEqual(typeof result.nextId, 'function');
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require (cached)',
        function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, result);
            assert.strictEqual(fake.provider.enable.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.callCount,
                1
            );
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var result;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            result = freshRequire();
        });

        it('falls back to a no-op provider with the full API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (k) {
                assert.strictEqual(typeof result[k], 'function', k);
            });
        });

        it('no-op methods do not throw', function () {
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('addProbe returns an object with a fire function', function () {
            var p = result.addProbe('x');
            assert.strictEqual(typeof p, 'object');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var probes = result._rstfy_probes;
            assert.strictEqual(typeof probes, 'object');
            var keys = Object.keys(probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof probes[k].fire, 'function');
            });
        });

        it('nextId increments from 1', function () {
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('fresh loads', function () {
        it('resets the id counter on a fresh load', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var first = freshRequire();
            first.nextId();
            first.nextId();
            var second = freshRequire();
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
