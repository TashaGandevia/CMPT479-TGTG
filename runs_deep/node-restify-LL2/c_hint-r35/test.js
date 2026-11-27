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
    var originalLoad = Module._load;
    var loadStub;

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
            return originalLoad.apply(Module, arguments);
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            var provider = loadFresh();

            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with fire()', function () {
            var provider = loadFresh();
            var probe = provider.addProbe('x', 'int');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            var provider = loadFresh();

            assert.strictEqual(typeof provider._rstfy_probes, 'object');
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
            var provider = loadFresh();

            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
        });

        it('a fresh load creates a new provider with ID reset', function () {
            var first = loadFresh();
            first.nextId();
            first.nextId();
            var second = loadFresh();

            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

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
        });

        it('creates a provider named "restify" and returns it', function () {
            var provider = loadFresh();

            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe and stores the result', function () {
            var provider = loadFresh();
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);

            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.strictEqual(
                    provider._rstfy_probes[args[0]].name,
                    args[0]
                );
            });
        });

        it('enables the provider once, after adding probes', function () {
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

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not recreate the provider on subsequent requires',
            function () {
                loadFresh();
                require('../lib/dtrace.js');
                require('../lib/dtrace.js');

                assert.ok(createStub.calledOnce);
                assert.ok(fakeProvider.enable.calledOnce);
            });
    });
});
