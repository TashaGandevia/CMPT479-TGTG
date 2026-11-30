'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require(DTRACE_PATH);
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var savedCache;

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    function stubDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return {
                    probeName: name,
                    fire: sinon.spy()
                };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return {
            dtrace: dtrace,
            provider: provider
        };
    }

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the expected methods', function () {
            var provider = freshLoad();
            assert.strictEqual(typeof provider, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var provider = freshLoad();
            var probe = provider.addProbe('foo', 'char *');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('fallback no-op methods do not throw', function () {
            var provider = freshLoad();
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.disable();
                provider.removeProbe();
            });
        });

        it('registers every probe into _rstfy_probes with a fire function', function () {
            var provider = freshLoad();
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        var mock;

        beforeEach(function () {
            mock = makeMockDtrace();
            stubDtraceProvider(function () {
                return mock.dtrace;
            });
        });

        it('creates a provider named "restify"', function () {
            var provider = freshLoad();
            assert.strictEqual(mock.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                mock.dtrace.createDTraceProvider.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock.provider);
        });

        it('adds each probe with its name as first argument', function () {
            var provider = freshLoad();
            var calls = mock.provider.addProbe.args;
            assert.ok(calls.length > 0);
            calls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                calls.length);
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            var provider = freshLoad();
            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].probeName,
                    name);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshLoad();
            assert.strictEqual(mock.provider.enable.callCount, 1);
            assert.ok(mock.provider.enable.calledAfter(
                mock.provider.addProbe.lastCall));
        });

        it('adds a nextId function that returns increasing integers from 1', function () {
            var provider = freshLoad();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var a = freshLoad();
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });

        it('shares nextId counter across requires', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var a = freshLoad();
            var first = a.nextId();
            var second = require(DTRACE_PATH).nextId();
            assert.strictEqual(second, first + 1);
        });

        it('creates a new provider after the module cache is cleared', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var a = freshLoad();
            var b = freshLoad();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });
});
