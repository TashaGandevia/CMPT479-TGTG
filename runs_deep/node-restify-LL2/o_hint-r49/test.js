'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(stub) {
    delete require.cache[DTRACE_PATH];
    var original = Module._load;
    var loadStub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return stub(request);
        }
        return original.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        loadStub.restore();
    }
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

        it('exports a no-op provider with the expected API', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function', name);
                }
            );
        });

        it('registers probes with fire functions', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('adds a nextId function returning incrementing ids', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider, adds probes and enables', function () {
            var probeObjs = [];
            var fake = {
                addProbe: sinon.spy(function () {
                    var p = { fire: function () {} };
                    probeObjs.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            var createSpy = sinon.spy(function () {
                return fake;
            });

            var provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });

            assert.strictEqual(provider, fake);
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');

            assert.ok(fake.addProbe.callCount > 0);
            assert.ok(fake.enable.calledOnce);

            // enable is called after all probes are added
            assert.ok(
                fake.addProbe.lastCall.calledBefore(fake.enable.firstCall)
            );

            var names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);

            fake.addProbe.args.forEach(function (args, i) {
                var name = args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(args.length > 1, 'probe has argument types');
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    probeObjs[i]
                );
            });
        });

        it('adds nextId to the provider', function () {
            var fake = {
                addProbe: function () {
                    return { fire: function () {} };
                },
                enable: function () {}
            };
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
