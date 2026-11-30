'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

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

    function makeFakeProvider() {
        return {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var fake = makeFakeProvider();
            var createSpy = sinon.spy(function () {
                return fake;
            });
            var provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });

            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('registers every probe and stores it in _rstfy_probes', function () {
            var fake = makeFakeProvider();
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
            fake.addProbe.getCalls().forEach(function (call) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(call.thisValue, fake);
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('falls back to a stub if createDTraceProvider throws', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the full interface', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('stub addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('stub methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var provider = loadFresh(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('is also added to a real/fake provider', function () {
            var fake = makeFakeProvider();
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('no dtrace');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
