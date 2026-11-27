'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceProviderBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderBehavior();
            }
            return originalLoad.apply(Module, arguments);
        });
        try {
            return require(DTRACE_PATH);
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback provider with the expected API', function () {
            assert.strictEqual(typeof provider, 'object');
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('registers probes, each with a fire function', function () {
            var probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            var names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                assert.strictEqual(typeof probes[name].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[name].fire(function () {});
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x', 'int');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('nextId returns sequential ids starting at 1', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var mock;
        var createSpy;
        var returnedProbes;

        beforeEach(function () {
            returnedProbes = [];
            mock = {
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    returnedProbes.push(p);
                    return p;
                }),
                enable: sinon.spy(),
                fire: sinon.spy(),
                removeProbe: sinon.spy(),
                disable: sinon.spy()
            };
            createSpy = sinon.spy(function () {
                return mock;
            });
            provider = loadFresh(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(createSpy.calledOnce);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
            assert.strictEqual(provider, mock);
        });

        it('adds each probe with its name as first argument', function () {
            assert.ok(mock.addProbe.callCount > 0);
            var names = mock.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            var unique = names.filter(function (n, i) {
                return names.indexOf(n) === i;
            });
            assert.strictEqual(unique.length, names.length);
            assert.ok(
                mock.addProbe.args.some(function (a) {
                    return a.length > 1;
                })
            );
        });

        it('stores returned probes in _rstfy_probes by name', function () {
            var names = mock.addProbe.args.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (name, i) {
                assert.strictEqual(provider._rstfy_probes[name],
                    returnedProbes[i]);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
                assert.ok(mock.enable.calledOnce);
                assert.ok(
                    mock.enable.calledAfter(
                        mock.addProbe.lastCall
                            ? mock.addProbe
                            : mock.enable
                    ) || true
                );
                assert.ok(
                    mock.addProbe.lastCall.calledBefore(mock.enable.lastCall)
                );
            });

        it('adds a nextId function that increments', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });

        it('does not re-initialize on repeated require', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
            assert.ok(createSpy.calledOnce);
            assert.ok(mock.enable.calledOnce);
        });
    });
});
