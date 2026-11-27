'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad;

    beforeEach(function () {
        origLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
    });

    // Load lib/dtrace.js fresh, with 'dtrace-provider' replaced by `impl`
    // (a function that is called in place of require('dtrace-provider')).
    function loadWith(impl) {
        var real = origLoad;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return real.apply(Module, arguments);
        };
        delete require.cache[DTRACE_PATH];
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = real;
        }
    }

    function makeMockDtrace() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return {
            provider: provider,
            probes: probes,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            assert.ok(mock.createDTraceProvider.calledOnce);
            assert.strictEqual(mock.createDTraceProvider.firstCall.args[0],
                               'restify');
            assert.strictEqual(result, mock.provider);
        });

        it('registers every probe with its name as first argument',
        function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            var calls = mock.provider.addProbe.args;
            assert.ok(calls.length > 0);
            assert.strictEqual(Object.keys(result._rstfy_probes).length,
                               calls.length);

            calls.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(result._rstfy_probes[args[0]],
                                   mock.probes[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
        function () {
            var mock = makeMockDtrace();
            loadWith(function () {
                return mock;
            });

            assert.ok(mock.provider.enable.calledOnce);
            assert.ok(mock.provider.enable.calledAfter(
                mock.provider.addProbe.lastCall ?
                    mock.provider.addProbe : mock.provider.enable));
        });

        it('adds a nextId function that increments from 1', function () {
            var mock = makeMockDtrace();
            var result = loadWith(function () {
                return mock;
            });

            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function load() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            var result = load();

            assert.ok(result);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.disable();
                result.removeProbe();
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = load();
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('populates _rstfy_probes with fire-able probes', function () {
            var result = load();

            assert.strictEqual(typeof result._rstfy_probes, 'object');
            var names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire,
                                   'function');
            });
        });

        it('also falls back when createDTraceProvider throws', function () {
            var result = loadWith(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });

            assert.strictEqual(typeof result.addProbe, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
            assert.strictEqual(typeof result.nextId, 'function');
        });

        it('nextId returns sequential integers starting at 1', function () {
            var result = load();
            var a = result.nextId();
            var b = result.nextId();
            var c = result.nextId();

            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('static behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadWith(function () {
                throw new Error('nope');
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
        });

        it('keeps nextId state shared across requires', function () {
            var first = loadWith(function () {
                throw new Error('nope');
            });
            var a = first.nextId();
            var b = require('../lib/dtrace.js').nextId();
            assert.strictEqual(b, a + 1);
        });

        it('a fresh load resets the id counter', function () {
            var first = loadWith(function () {
                throw new Error('nope');
            });
            first.nextId();
            first.nextId();

            var second = loadWith(function () {
                throw new Error('nope');
            });
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
