'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Load lib/dtrace.js fresh. `dtraceImpl` is what require('dtrace-provider')
    // should return; if null, require('dtrace-provider') throws.
    function loadFresh(dtraceImpl) {
        clearCache();
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (dtraceImpl === null) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return dtraceImpl;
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

    function makeMockDtrace() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.stub(), name: 'mockprobe' };
            }),
            enable: sinon.stub(),
            disable: sinon.stub(),
            fire: sinon.stub(),
            removeProbe: sinon.stub()
        };
        return {
            provider: provider,
            createDTraceProvider: sinon.stub().returns(provider)
        };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('with a working dtrace-provider', function () {
        it('creates a provider named "restify" and returns it', function () {
            var mock = makeMockDtrace();
            var result = loadFresh(mock);

            assert.strictEqual(mock.createDTraceProvider.callCount, 1);
            assert.strictEqual(mock.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(result, mock.provider);
        });

        it('enables the provider exactly once', function () {
            var mock = makeMockDtrace();
            loadFresh(mock);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });

        it('registers every probe with its name as first argument',
        function () {
            var mock = makeMockDtrace();
            var result = loadFresh(mock);
            var names = Object.keys(result._rstfy_probes);

            assert.ok(names.length > 0);
            assert.strictEqual(mock.provider.addProbe.callCount,
                names.length);

            var calledNames = mock.provider.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(calledNames.slice().sort(),
                names.slice().sort());
            calledNames.forEach(function (n) {
                assert.strictEqual(typeof n, 'string');
            });
        });

        it('stores the probes returned by addProbe in _rstfy_probes',
        function () {
            var mock = makeMockDtrace();
            var result = loadFresh(mock);

            Object.keys(result._rstfy_probes).forEach(function (name) {
                var probe = result._rstfy_probes[name];
                assert.strictEqual(probe.name, 'mockprobe');
                assert.strictEqual(typeof probe.fire, 'function');
            });
        });

        it('enables after all probes are added', function () {
            var mock = makeMockDtrace();
            loadFresh(mock);
            var lastAdd = mock.provider.addProbe.lastCall;
            assert.ok(mock.provider.enable.calledAfter(lastAdd));
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var result = loadFresh(null);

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

        it('populates _rstfy_probes with firable stub probes', function () {
            var result = loadFresh(null);
            var names = Object.keys(result._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = result._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = loadFresh(null);
            var p = result.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('also falls back if createDTraceProvider throws', function () {
            var result = loadFresh({
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.ok(Object.keys(result._rstfy_probes).length > 0);
        });
    });

    describe('nextId', function () {
        it('is attached to the provider as a function', function () {
            var result = loadFresh(null);
            assert.strictEqual(typeof result.nextId, 'function');
        });

        it('returns sequentially increasing ids starting from 1', function () {
            var result = loadFresh(null);
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('works with a mock dtrace provider too', function () {
            var result = loadFresh(makeMockDtrace());
            var a = result.nextId();
            var b = result.nextId();
            assert.strictEqual(b, a + 1);
        });
    });

    describe('singleton behavior', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(null);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });

        it('does not re-register probes on repeated require', function () {
            var mock = makeMockDtrace();
            loadFresh(mock);
            var count = mock.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(mock.provider.addProbe.callCount, count);
            assert.strictEqual(mock.provider.enable.callCount, 1);
        });

        it('keeps nextId state across repeated require', function () {
            var first = loadFresh(null);
            first.nextId();
            var second = require(DTRACE_PATH);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
