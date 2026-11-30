'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var loadStub;
    var savedCache;

    function freshLoad(fakeDtrace, shouldThrow) {
        delete require.cache[DTRACE_PATH];
        var orig = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                if (shouldThrow) {
                    throw new Error('Cannot find module dtrace-provider');
                }
                return fakeDtrace;
            }
            return orig.apply(Module, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFake() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy(),
            disable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probes };
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    it('creates a provider named restify when dtrace-provider is available', function () {
        var fake = makeFake();
        var result = freshLoad(fake.dtrace, false);

        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        assert.strictEqual(
            fake.dtrace.createDTraceProvider.firstCall.args[0],
            'restify'
        );
        assert.strictEqual(result, fake.provider);
    });

    it('registers every probe, enables the provider once', function () {
        var fake = makeFake();
        var result = freshLoad(fake.dtrace, false);

        assert.ok(fake.provider.addProbe.callCount > 0);
        assert.strictEqual(fake.provider.enable.callCount, 1);

        var names = fake.provider.addProbe.args.map(function (a) {
            assert.strictEqual(typeof a[0], 'string');
            return a[0];
        });

        assert.deepStrictEqual(
            Object.keys(result._rstfy_probes).sort(),
            names.slice().sort()
        );

        fake.provider.addProbe.args.forEach(function (a, i) {
            assert.strictEqual(result._rstfy_probes[a[0]], fake.probes[i]);
        });
    });

    it('enables after all probes are added', function () {
        var fake = makeFake();
        freshLoad(fake.dtrace, false);
        var lastAdd = fake.provider.addProbe.lastCall;
        assert.ok(fake.provider.enable.calledAfter(lastAdd));
    });

    it('falls back to a no-op provider when dtrace-provider fails to load', function () {
        var result = freshLoad(null, true);

        assert.strictEqual(typeof result.fire, 'function');
        assert.strictEqual(typeof result.enable, 'function');
        assert.strictEqual(typeof result.addProbe, 'function');
        assert.strictEqual(typeof result.removeProbe, 'function');
        assert.strictEqual(typeof result.disable, 'function');
        assert.strictEqual(typeof result.nextId, 'function');

        var keys = Object.keys(result._rstfy_probes);
        assert.ok(keys.length > 0);
        keys.forEach(function (k) {
            assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
            assert.strictEqual(result._rstfy_probes[k].fire(), undefined);
        });
    });

    it('fallback addProbe returns an object with a fire function', function () {
        var result = freshLoad(null, true);
        var p = result.addProbe('x');
        assert.strictEqual(typeof p.fire, 'function');
        assert.strictEqual(result.enable(), undefined);
        assert.strictEqual(result.disable(), undefined);
    });

    it('nextId returns sequential ids starting at 1', function () {
        var fake = makeFake();
        var result = freshLoad(fake.dtrace, false);

        assert.strictEqual(result.nextId(), 1);
        assert.strictEqual(result.nextId(), 2);
        assert.strictEqual(result.nextId(), 3);
    });

    it('nextId works on the fallback provider too', function () {
        var result = freshLoad(null, true);
        var a = result.nextId();
        var b = result.nextId();
        assert.strictEqual(b, a + 1);
    });

    it('returns the same singleton when required again', function () {
        var fake = makeFake();
        var first = freshLoad(fake.dtrace, false);
        var second = require('../lib/dtrace.js');
        assert.strictEqual(first, second);
        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
    });

    it('each fresh load gets its own id counter', function () {
        var r1 = freshLoad(makeFake().dtrace, false);
        r1.nextId();
        r1.nextId();
        var r2 = freshLoad(makeFake().dtrace, false);
        assert.strictEqual(r2.nextId(), 1);
    });
});
