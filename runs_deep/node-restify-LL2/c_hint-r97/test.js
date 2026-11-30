'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad;
    var dtraceBehavior;

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        origLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return origLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('returns a fallback no-op provider', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(typeof provider.addProbe().fire, 'function');
        });

        it('registers a probe object for each defined probe', function () {
            var provider = loadFresh();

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

        it('adds nextId which increments sequentially', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            fakeProvider = {
                enable: sinon.spy(),
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                fire: function () {}
            };
            createStub = sinon.stub().returns(fakeProvider);
            dtraceBehavior = function () {
                return { createDTraceProvider: createStub };
            };
        });

        it('creates a provider named restify', function () {
            var provider = loadFresh();

            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first arg and stores it',
            function () {
                var provider = loadFresh();

                assert.ok(fakeProvider.addProbe.callCount > 0);
                var names = fakeProvider.addProbe.args.map(function (a) {
                    return a[0];
                });
                assert.deepStrictEqual(
                    Object.keys(provider._rstfy_probes).sort(),
                    names.slice().sort()
                );
                names.forEach(function (n) {
                    assert.strictEqual(typeof n, 'string');
                    assert.strictEqual(provider._rstfy_probes[n].name, n);
                });
                // probe argument types follow the name
                fakeProvider.addProbe.args.forEach(function (a) {
                    assert.ok(a.length > 1);
                    a.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
            });

        it('enables the provider exactly once, after adding probes',
            function () {
                loadFresh();

                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(
                    fakeProvider.addProbe.lastCall.calledBefore(
                        fakeProvider.enable.firstCall
                    )
                );
            });

        it('attaches nextId to the provider', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });

        it('returns the same provider on subsequent requires', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
