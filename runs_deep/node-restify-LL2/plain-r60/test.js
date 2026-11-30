'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var originalLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceBehavior === 'throw') {
                    throw new Error('dtrace-provider unavailable');
                }
                return dtraceBehavior;
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeMockDtrace() {
        var probeObjs = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy() };
                probeObjs.push(p);
                return p;
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return {
            provider: provider,
            probeObjs: probeObjs,
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a stub provider with the full interface', function () {
            var p = loadFresh('throw');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof p[name], 'function', name);
                }
            );
            assert.strictEqual(typeof p.nextId, 'function');
        });

        it('stub addProbe returns an object with fire()', function () {
            var p = loadFresh('throw');
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers every probe in _rstfy_probes with a fire function', function () {
            var p = loadFresh('throw');
            var keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof p._rstfy_probes[k].fire, 'function');
            });
        });

        it('stub enable/disable/fire/removeProbe do not throw', function () {
            var p = loadFresh('throw');
            assert.doesNotThrow(function () {
                p.enable();
                p.fire();
                p.removeProbe();
                p.disable();
            });
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named "restify" and returns it', function () {
            var mock = makeMockDtrace();
            var p = loadFresh(mock);
            assert.strictEqual(mock.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                mock.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(p, mock.provider);
        });

        it('adds each probe with its name as first argument and enables once', function () {
            var mock = makeMockDtrace();
            var p = loadFresh(mock);
            var keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(mock.provider.addProbe.callCount, keys.length);
            var names = mock.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(names.slice().sort(), keys.slice().sort());
            mock.provider.addProbe.args.forEach(function (a) {
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });

        it('stores the probe returned by addProbe under its name', function () {
            var mock = makeMockDtrace();
            var p = loadFresh(mock);
            mock.provider.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(p._rstfy_probes[a[0]], mock.probeObjs[i]);
            });
        });

        it('enables after all probes were added', function () {
            var mock = makeMockDtrace();
            loadFresh(mock);
            assert.ok(
                mock.provider.enable.calledAfter(
                    mock.provider.addProbe.lastCall
                )
            );
        });
    });

    describe('nextId', function () {
        it('returns sequential ids starting at 1', function () {
            var p = loadFresh('throw');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var a = loadFresh('throw');
            var b = require(DTRACE_PATH);
            assert.strictEqual(a, b);
        });

        it('does not re-add probes on repeated require', function () {
            var mock = makeMockDtrace();
            loadFresh(mock);
            var count = mock.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(mock.provider.addProbe.callCount, count);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });
    });
});
