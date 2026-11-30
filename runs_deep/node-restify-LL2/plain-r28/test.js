'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var loadStub;

    function freshLoad(dtraceImpl) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceImpl(request);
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

    function makeMockProvider(calls) {
        var provider = {
            addProbe: sinon.spy(function () {
                calls.push('addProbe');
                return { fire: function () {}, name: arguments[0] };
            }),
            enable: sinon.spy(function () {
                calls.push('enable');
            })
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

    describe('with a working dtrace-provider', function () {
        it('creates a provider named restify and returns it', function () {
            var calls = [];
            var provider = makeMockProvider(calls);
            var create = sinon.spy(function () {
                return provider;
            });

            var result = freshLoad(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers every probe, then enables the provider once', function () {
            var calls = [];
            var provider = makeMockProvider(calls);

            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });

            assert.ok(provider.addProbe.callCount > 0);
            assert.strictEqual(provider.enable.callCount, 1);
            assert.strictEqual(calls[calls.length - 1], 'enable');
            assert.strictEqual(
                calls.filter(function (c) {
                    return c === 'enable';
                }).length,
                1
            );

            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, provider.addProbe.callCount);

            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                var probe = result._rstfy_probes[args[0]];
                assert.ok(probe);
                assert.strictEqual(probe.name, args[0]);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('calls addProbe with the provider as `this`', function () {
            var calls = [];
            var provider = makeMockProvider(calls);
            freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });
            provider.addProbe.thisValues.forEach(function (t) {
                assert.strictEqual(t, provider);
            });
        });
    });

    describe('fallback provider', function () {
        function assertNoopProvider(p) {
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            assert.strictEqual(p.removeProbe(), undefined);
            assert.strictEqual(p.disable(), undefined);
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        }

        it('is used when requiring dtrace-provider throws', function () {
            var result = freshLoad(function () {
                throw new Error('Cannot find module');
            });
            assertNoopProvider(result);
        });

        it('is used when createDTraceProvider throws', function () {
            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assertNoopProvider(result);
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = freshLoad(function () {
                throw new Error('nope');
            });
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                result._rstfy_probes[n].fire();
            });
        });
    });

    describe('nextId', function () {
        it('is added to the provider and returns increasing ids from 1', function () {
            var result = freshLoad(function () {
                throw new Error('nope');
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('is added to a real/mock provider too', function () {
            var provider = makeMockProvider([]);
            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return provider;
                    }
                };
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same object on repeated require', function () {
            var first = freshLoad(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
