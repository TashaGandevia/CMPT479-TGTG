'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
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

    function throwing() {
        throw new Error('Cannot find module dtrace-provider');
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('falls back to a no-op provider', function () {
            var provider = loadFresh(throwing);
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('fallback addProbe returns an object with fire()', function () {
            var provider = loadFresh(throwing);
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers every probe into _rstfy_probes', function () {
            var provider = loadFresh(throwing);
            assert.ok(provider._rstfy_probes);
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = loadFresh(throwing);
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var probeCounter;

        function make() {
            probeCounter = 0;
            fake = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function () {
                    return { id: ++probeCounter, fire: sinon.spy() };
                })
            };
            return {
                createDTraceProvider: sinon.spy(function () {
                    return fake;
                })
            };
        }

        it('creates a provider named "restify" and uses it', function () {
            var dtrace = make();
            var provider = loadFresh(function () {
                return dtrace;
            });
            assert.strictEqual(dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name as first argument', function () {
            var dtrace = make();
            var provider = loadFresh(function () {
                return dtrace;
            });
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.addProbe.callCount, names.length);
            fake.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                assert.strictEqual(args[0], names[i]);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
        });

        it('stores the returned probes in _rstfy_probes', function () {
            var dtrace = make();
            var provider = loadFresh(function () {
                return dtrace;
            });
            Object.keys(provider._rstfy_probes).forEach(function (n, i) {
                assert.strictEqual(provider._rstfy_probes[n].id, i + 1);
            });
        });

        it('enables the provider once, after adding probes', function () {
            var dtrace = make();
            loadFresh(function () {
                return dtrace;
            });
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('attaches a working nextId', function () {
            var dtrace = make();
            var provider = loadFresh(function () {
                return dtrace;
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back if createDTraceProvider throws', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(typeof provider.addProbe('x').fire,
                'function');
        });
    });

    describe('static provider behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(throwing);
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });
    });
});
