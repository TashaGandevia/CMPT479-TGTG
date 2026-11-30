'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    Module._load = function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(DTRACE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

function makeFakeProvider() {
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

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the provider API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('stub addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            assert.ok(provider._rstfy_probes);
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates provider named restify, adds probes and enables it',
            function () {
                var fake = makeFakeProvider();
                var create = sinon.spy(function () {
                    return fake;
                });
                var result = loadFresh(function () {
                    return { createDTraceProvider: create };
                });

                assert.strictEqual(result, fake);
                assert.ok(create.calledOnce);
                assert.strictEqual(create.firstCall.args[0], 'restify');

                assert.ok(fake.addProbe.callCount > 0);
                assert.strictEqual(
                    fake.addProbe.callCount,
                    Object.keys(fake._rstfy_probes).length
                );
                assert.ok(fake.enable.calledOnce);
                assert.ok(fake.enable.calledAfter(fake.addProbe));
            });

        it('passes probe name first to addProbe and stores returned probe',
            function () {
                var fake = makeFakeProvider();
                loadFresh(function () {
                    return {
                        createDTraceProvider: function () {
                            return fake;
                        }
                    };
                });

                fake.addProbe.getCalls().forEach(function (call, i) {
                    var name = call.args[0];
                    assert.strictEqual(typeof name, 'string');
                    assert.ok(call.args.length > 1, 'has argument types');
                    assert.strictEqual(call.thisValue, fake);
                    assert.strictEqual(
                        fake._rstfy_probes[name],
                        call.returnValue
                    );
                });
            });

        it('adds nextId to the provider', function () {
            var fake = makeFakeProvider();
            var result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            first.nextId();
            assert.strictEqual(second.nextId(), 2);
        });

        it('a fresh load resets the id counter', function () {
            var first = loadFresh(function () {
                throw new Error('nope');
            });
            first.nextId();
            first.nextId();
            var second = loadFresh(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
