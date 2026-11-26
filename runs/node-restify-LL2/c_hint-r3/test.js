'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var fakeLoader;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        fakeLoader = dtraceBehaviour;
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return fakeLoader();
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        fakeLoader = null;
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

        it('registers a probe object for every probe', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire, 'function');
                // should not throw
                provider._rstfy_probes[n].fire(function () {});
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns incrementing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var fake;
        var createStub;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return {name: name, fire: function () {}};
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fake);
            provider = loadFresh(function () {
                return {createDTraceProvider: createStub};
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with name as first argument', function () {
            assert.ok(fake.addProbe.callCount > 0);
            var names = fake.addProbe.args.map(function (a) {
                return a[0];
            });
            names.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
            assert.deepStrictEqual(Object.keys(provider._rstfy_probes),
                names);
        });

        it('stores the returned probes by name', function () {
            fake.addProbe.args.forEach(function (a, i) {
                var ret = fake.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[a[0]], ret);
            });
        });

        it('passes probe argument types after the name', function () {
            fake.addProbe.args.forEach(function (a) {
                assert.ok(a.length > 1);
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('enables the provider once, after probes are added', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(fake.enable.calledAfter(
                fake.addProbe.lastCall.args ?
                    fake.addProbe : fake.addProbe));
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('returns the same provider on repeated require', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
        });
    });
});
