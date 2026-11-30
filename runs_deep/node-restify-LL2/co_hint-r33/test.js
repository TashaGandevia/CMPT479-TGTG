'use strict';

var assert = require('assert');
var path = require('path');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    // Load a fresh copy of lib/dtrace.js. If `mock` is an Error, requiring
    // 'dtrace-provider' throws it; otherwise `mock` is returned as the module.
    function loadFresh(mock) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (mock instanceof Error) {
                    throw mock;
                }
                return mock;
            }
            return originalLoad.apply(this, arguments);
        };
        delete require.cache[DTRACE_PATH];
        var res = require(DTRACE_PATH);
        Module._load = originalLoad;
        return res;
    }

    function makeMock() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probes };
    }

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(new Error('Cannot find module'));
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function', n);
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
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var m = makeMock();
            var provider = loadFresh(m.dtrace);
            assert.strictEqual(provider, m.provider);
            assert.ok(m.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                m.dtrace.createDTraceProvider.firstCall.args[0], 'restify');
        });

        it('adds each probe with its name first and arg types after',
            function () {
                var m = makeMock();
                var provider = loadFresh(m.dtrace);
                var calls = m.provider.addProbe.getCalls();
                assert.ok(calls.length > 0);
                calls.forEach(function (c) {
                    assert.strictEqual(typeof c.args[0], 'string');
                    c.args.slice(1).forEach(function (a) {
                        assert.strictEqual(typeof a, 'string');
                    });
                });
                var names = calls.map(function (c) {
                    return c.args[0];
                });
                assert.deepStrictEqual(
                    Object.keys(provider._rstfy_probes), names);
            });

        it('stores the probes returned by addProbe', function () {
            var m = makeMock();
            var provider = loadFresh(m.dtrace);
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length, m.probes.length);
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                var m = makeMock();
                loadFresh(m.dtrace);
                assert.ok(m.provider.enable.calledOnce);
                assert.ok(m.provider.enable.calledAfter(
                    m.provider.addProbe.lastCall ?
                        m.provider.addProbe : m.provider.enable));
            });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var provider = loadFresh(new Error('nope'));
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('has independent counters per fresh load', function () {
            var a = loadFresh(new Error('nope'));
            a.nextId();
            a.nextId();
            var b = loadFresh(new Error('nope'));
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('static export', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(new Error('nope'));
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            var id = first.nextId();
            assert.strictEqual(second.nextId(), id + 1);
        });
    });
});
