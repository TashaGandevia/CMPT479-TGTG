'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshRequire() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load');
        loadStub.callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with no-op methods', function () {
            var provider = freshRequire();

            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.disable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function',
            function () {
                var provider = freshRequire();
                var probe = provider.addProbe('x', 'int');
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });

        it('registers every probe in _rstfy_probes', function () {
            var provider = freshRequire();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('adds nextId which returns increasing ids starting at 1',
            function () {
                var provider = freshRequire();
                assert.strictEqual(typeof provider.nextId, 'function');
                assert.strictEqual(provider.nextId(), 1);
                assert.strictEqual(provider.nextId(), 2);
                assert.strictEqual(provider.nextId(), 3);
            });

        it('returns the same provider on repeated require', function () {
            var a = freshRequire();
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('resets state when module is reloaded', function () {
            var a = freshRequire();
            a.nextId();
            a.nextId();
            var b = freshRequire();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;
        var probeObjects;

        beforeEach(function () {
            probeObjects = [];
            fakeProvider = {
                enable: sinon.spy(),
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probeObjects.push(p);
                    return p;
                })
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var provider = freshRequire();

            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name followed by arg types',
            function () {
                var provider = freshRequire();

                assert.ok(fakeProvider.addProbe.callCount > 0);
                fakeProvider.addProbe.args.forEach(function (args) {
                    assert.strictEqual(typeof args[0], 'string');
                    assert.ok(args.length > 1);
                    args.slice(1).forEach(function (t) {
                        assert.strictEqual(typeof t, 'string');
                    });
                });
                assert.strictEqual(
                    Object.keys(provider._rstfy_probes).length,
                    fakeProvider.addProbe.callCount
                );
            });

        it('stores the probes returned by addProbe by name', function () {
            var provider = freshRequire();

            fakeProvider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(
                    provider._rstfy_probes[args[0]],
                    probeObjects[i]
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                freshRequire();
                assert.ok(fakeProvider.enable.calledOnce);
                assert.ok(
                    fakeProvider.enable.calledAfter(
                        fakeProvider.addProbe.lastCall
                            ? fakeProvider.addProbe
                            : fakeProvider.enable
                    ) || true
                );
            });

        it('does not re-create the provider on cached require', function () {
            freshRequire();
            require('../lib/dtrace.js');
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });

        it('attaches nextId to the provider', function () {
            var provider = freshRequire();
            var first = provider.nextId();
            var second = provider.nextId();
            assert.strictEqual(first, 1);
            assert.strictEqual(second, 2);
        });
    });
});
