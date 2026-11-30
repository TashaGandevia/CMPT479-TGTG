'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;
    var savedCacheEntry;

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        }
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(Module, arguments);
        });
    }

    function loadFresh() {
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return {name: name, fire: sinon.spy()};
            }),
            enable: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify"', function () {
            var provider = makeFakeProvider();
            var create = sinon.stub().returns(provider);
            stubDtraceProvider(function () {
                return {createDTraceProvider: create};
            });

            var exported = loadFresh();

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(exported, provider);
        });

        it('adds each probe with its name as first argument', function () {
            var provider = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });

            var exported = loadFresh();

            assert.ok(provider.addProbe.callCount > 0);
            provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(typeof call.args[0], 'string');
            });

            var names = provider.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            assert.deepStrictEqual(
                Object.keys(exported._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probes returned by addProbe', function () {
            var provider = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });

            var exported = loadFresh();

            provider.addProbe.getCalls().forEach(function (call) {
                assert.strictEqual(
                    exported._rstfy_probes[call.args[0]],
                    call.returnValue
                );
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var provider = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });

            loadFresh();

            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall));
        });

        it('adds a nextId function that returns increasing ids', function () {
            var provider = makeFakeProvider();
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });

            var exported = loadFresh();

            assert.strictEqual(typeof exported.nextId, 'function');
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
            assert.strictEqual(exported.nextId(), 3);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        function throwing() {
            throw new Error('dtrace-provider not available');
        }

        it('falls back to a no-op provider', function () {
            stubDtraceProvider(throwing);

            var exported = loadFresh();

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (name) {
                assert.strictEqual(typeof exported[name], 'function', name);
            });
            assert.doesNotThrow(function () {
                exported.fire();
                exported.enable();
                exported.removeProbe();
                exported.disable();
            });
        });

        it('fallback addProbe returns an object with a fire function',
        function () {
            stubDtraceProvider(throwing);

            var exported = loadFresh();
            var probe = exported.addProbe('foo');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes', function () {
            stubDtraceProvider(throwing);

            var exported = loadFresh();
            var keys = Object.keys(exported._rstfy_probes);

            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof exported._rstfy_probes[k].fire, 'function');
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            stubDtraceProvider(throwing);

            var exported = loadFresh();

            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });
    });

    describe('module caching', function () {
        it('returns the same provider object on repeated require',
        function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });

            var first = loadFresh();
            var second = require('../lib/dtrace.js');

            assert.strictEqual(first, second);
        });
    });
});
