'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var originalLoad = Module._load;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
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

    function throwingDtrace() {
        throw new Error('no dtrace-provider');
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        it('exports a fallback provider with the expected API', function () {
            var provider = loadFresh(throwingDtrace);

            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var provider = loadFresh(throwingDtrace);
            var probe = provider.addProbe('x');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers probes in _rstfy_probes, each with fire()', function () {
            var provider = loadFresh(throwingDtrace);
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns sequential ids starting at 1', function () {
            var provider = loadFresh(throwingDtrace);

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        function makeDtrace() {
            var probeObjs = [];
            var fake = {
                fire: sinon.spy(),
                enable: sinon.spy(),
                disable: sinon.spy(),
                removeProbe: sinon.spy(),
                addProbe: sinon.spy(function () {
                    var p = { fire: sinon.spy() };
                    probeObjs.push(p);
                    return p;
                })
            };
            var dtrace = {
                createDTraceProvider: sinon.spy(function () {
                    return fake;
                })
            };
            return { dtrace: dtrace, fake: fake, probes: probeObjs };
        }

        it('creates a provider named "restify" and exports it', function () {
            var m = makeDtrace();
            var provider = loadFresh(function () {
                return m.dtrace;
            });

            assert.strictEqual(m.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(m.dtrace.createDTraceProvider.firstCall.args[0],
                'restify');
            assert.strictEqual(provider, m.fake);
        });

        it('adds each probe with its name first and stores the result', function () {
            var m = makeDtrace();
            var provider = loadFresh(function () {
                return m.dtrace;
            });

            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(m.fake.addProbe.callCount, names.length);

            m.fake.addProbe.getCalls().forEach(function (call, i) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name],
                    m.probes[i]);
            });
        });

        it('enables the provider exactly once', function () {
            var m = makeDtrace();
            loadFresh(function () {
                return m.dtrace;
            });

            assert.strictEqual(m.fake.enable.callCount, 1);
        });

        it('adds nextId to the provider', function () {
            var m = makeDtrace();
            var provider = loadFresh(function () {
                return m.dtrace;
            });

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = loadFresh(throwingDtrace);
            var second = require(DTRACE_PATH);

            assert.strictEqual(first, second);
        });
    });
});
