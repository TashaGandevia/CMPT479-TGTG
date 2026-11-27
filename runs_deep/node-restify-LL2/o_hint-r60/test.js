'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(behavior) {
        delete require.cache[DTRACE_PATH];
        if (loadStub) {
            loadStub.restore();
        }
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behavior();
            }
            return originalLoad.apply(this, arguments);
        });
        var result = require(DTRACE_PATH);
        loadStub.restore();
        loadStub = null;
        return result;
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with dtrace-provider available', function () {
        var provider;
        var mockProvider;
        var createSpy;

        beforeEach(function () {
            mockProvider = makeMockProvider();
            createSpy = sinon.spy(function () {
                return mockProvider;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('exports the created provider', function () {
            assert.strictEqual(provider, mockProvider);
        });

        it('adds each probe with its name as first argument', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(mockProvider.addProbe.callCount, names.length);
            var added = mockProvider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(added, names);
        });

        it('passes probe argument types after the name', function () {
            mockProvider.addProbe.args.forEach(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                assert.ok(a.length > 1);
            });
        });

        it('stores returned probes in _rstfy_probes', function () {
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(typeof provider._rstfy_probes[name].fire,
                    'function');
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(mockProvider.enable.callCount, 1);
        });

        it('enables after adding all probes', function () {
            assert.ok(mockProvider.enable.calledAfter(
                mockProvider.addProbe.lastCall));
        });

        it('defines nextId returning incrementing ids from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module');
            });
        });

        it('falls back to a no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
        });

        it('no-op methods do not throw', function () {
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with no-op probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('defines nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id1 = first.nextId();
            var id2 = second.nextId();
            assert.strictEqual(id2, id1 + 1);
        });

        it('does not re-add probes on repeated require', function () {
            var mock = makeMockProvider();
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return mock;
                    }
                };
            });
            var count = mock.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(mock.addProbe.callCount, count);
            assert.strictEqual(mock.enable.callCount, 1);
            assert.strictEqual(provider, mock);
        });
    });
});
