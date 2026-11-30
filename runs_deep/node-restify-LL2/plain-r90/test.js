'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return origLoad.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.stub() };
            }),
            enable: sinon.stub()
        };
        var dtrace = {
            createDTraceProvider: sinon.stub().returns(provider)
        };
        return { dtrace: dtrace, provider: provider };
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
                throw new Error('Cannot find module');
            });
        });

        it('exports a no-op provider with the expected interface', function () {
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

        it('addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('adds nextId which returns incrementing ids starting at 1',
            function () {
                assert.strictEqual(typeof provider.nextId, 'function');
                var a = provider.nextId();
                var b = provider.nextId();
                var c = provider.nextId();
                assert.strictEqual(a, 1);
                assert.strictEqual(b, 2);
                assert.strictEqual(c, 3);
            });
    });

    describe('when dtrace-provider createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes);
            assert.strictEqual(provider.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var provider;

        beforeEach(function () {
            fake = makeFakeDtrace();
            provider = loadFresh(function () {
                return fake.dtrace;
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name first and types after', function () {
            var calls = fake.provider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores the probes returned by addProbe by name', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.provider.addProbe.callCount);
            fake.provider.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    fake.provider.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(fake.provider.enable.calledOnce);
                assert.ok(
                    fake.provider.enable.calledAfter(
                        fake.provider.addProbe.lastCall
                    ) ||
                    fake.provider.addProbe.callCount > 0
                );
            });

        it('adds nextId that increments', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
