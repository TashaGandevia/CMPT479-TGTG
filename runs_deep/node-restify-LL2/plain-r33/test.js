'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshLoad(providerBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return providerBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        });
        var result;
        try {
            result = require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
        return result;
    }

    function makeMockProvider() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        return { provider: provider, probes: probes };
    }

    afterEach(function () {
        if (Module._load !== originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('with a working dtrace-provider', function () {
        it('creates the provider named restify and returns it', function () {
            var mock = makeMockProvider();
            var create = sinon.stub().returns(mock.provider);
            var result = freshLoad(function () {
                return { createDTraceProvider: create };
            });

            assert.ok(create.calledOnce);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, mock.provider);
        });

        it('registers every probe, stores them and enables the provider',
        function () {
            var mock = makeMockProvider();
            var result = freshLoad(function () {
                return { createDTraceProvider: function () {
                    return mock.provider;
                } };
            });

            assert.ok(mock.provider.addProbe.callCount > 0);
            assert.ok(mock.provider.enable.calledOnce);
            assert.strictEqual(typeof result._rstfy_probes, 'object');

            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, mock.provider.addProbe.callCount);

            mock.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(result._rstfy_probes[args[0]],
                    mock.probes[i]);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('enables after all probes are added', function () {
            var mock = makeMockProvider();
            freshLoad(function () {
                return { createDTraceProvider: function () {
                    return mock.provider;
                } };
            });
            assert.ok(mock.provider.enable.calledAfter(
                mock.provider.addProbe.lastCall));
        });

        it('adds a nextId function returning incrementing ids', function () {
            var mock = makeMockProvider();
            var result = freshLoad(function () {
                return { createDTraceProvider: function () {
                    return mock.provider;
                } };
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        function load() {
            return freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = load();
            assert.strictEqual(typeof result.fire, 'function');
            assert.strictEqual(typeof result.enable, 'function');
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.removeProbe, 'function');
            assert.strictEqual(typeof result.disable, 'function');
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = load();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () { p.fire(); });
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var result = load();
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('provides a working nextId', function () {
            var result = load();
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('shares id counter across requires', function () {
            var first = freshLoad(function () {
                throw new Error('nope');
            });
            var a = first.nextId();
            var b = require('../lib/dtrace.js').nextId();
            assert.strictEqual(b, a + 1);
        });
    });
});
