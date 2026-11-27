'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshRequire() {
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
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback provider with the no-op API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers every probe in _rstfy_probes with a fire function',
            function () {
                assert.ok(provider._rstfy_probes);
                var names = Object.keys(provider._rstfy_probes);
                assert.ok(names.length > 0);
                names.forEach(function (n) {
                    var probe = provider._rstfy_probes[n];
                    assert.ok(probe);
                    assert.strictEqual(typeof probe.fire, 'function');
                    assert.doesNotThrow(function () {
                        probe.fire(function () {});
                    });
                });
            });

        it('includes the well-known route probes', function () {
            assert.ok(provider._rstfy_probes['route-start']);
            assert.ok(provider._rstfy_probes['route-done']);
        });

        it('fallback no-op methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)',
            function () {
                assert.strictEqual(require(DTRACE_PATH), provider);
            });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var provider;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            provider = freshRequire();
        });

        it('creates a provider named "restify"', function () {
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name first, then argument types',
            function () {
                var count = Object.keys(provider._rstfy_probes).length;
                assert.ok(count > 0);
                assert.strictEqual(fakeProvider.addProbe.callCount, count);
                fakeProvider.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    assert.ok(args.length > 1);
                    args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
            });

        it('stores the probes returned by addProbe by name', function () {
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(
                    fakeProvider.enable.calledAfter(
                        fakeProvider.addProbe.lastCall
                    ) || fakeProvider.addProbe.lastCall.calledBefore(
                        fakeProvider.enable.firstCall
                    )
                );
            });

        it('adds nextId to the provider', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
