'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var savedCache;

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    function interceptDtraceProvider(handler) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return handler();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    function makeMockProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy()
        };
        return provider;
    }

    describe('when dtrace-provider is available', function () {
        var provider;
        var createStub;

        beforeEach(function () {
            provider = makeMockProvider();
            createStub = sinon.stub().returns(provider);
            interceptDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named "restify"', function () {
            var result = require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(result, provider);
        });

        it('registers every probe via addProbe, name first', function () {
            var result = require('../lib/dtrace.js');
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.strictEqual(provider.addProbe.callCount, keys.length);

            var names = provider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(names.slice().sort(), keys.slice().sort());
        });

        it('stores the probe returned by addProbe by name', function () {
            var result = require('../lib/dtrace.js');
            provider.addProbe.args.forEach(function (a, i) {
                var ret = provider.addProbe.returnValues[i];
                assert.strictEqual(result._rstfy_probes[a[0]], ret);
            });
        });

        it('calls enable exactly once, after probes are added', function () {
            require('../lib/dtrace.js');
            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall));
        });

        it('adds a nextId function', function () {
            var result = require('../lib/dtrace.js');
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            interceptDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            var result = require('../lib/dtrace.js');
            assert.strictEqual(typeof result, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.doesNotThrow(function () {
                result.fire();
                result.enable();
                result.removeProbe();
                result.disable();
            });
        });

        it('populates _rstfy_probes with firable probes', function () {
            var result = require('../lib/dtrace.js');
            var keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                var probe = result._rstfy_probes[k];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () { return []; });
                });
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var result = require('../lib/dtrace.js');
            var p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });
    });

    describe('nextId', function () {
        beforeEach(function () {
            interceptDtraceProvider(function () {
                throw new Error('no dtrace');
            });
        });

        it('starts at 1 and increments by one', function () {
            var result = require('../lib/dtrace.js');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('always returns positive increasing integers', function () {
            var result = require('../lib/dtrace.js');
            var prev = 0;
            for (var i = 0; i < 100; i++) {
                var id = result.nextId();
                assert.ok(Number.isInteger(id));
                assert.strictEqual(id, prev + 1);
                prev = id;
            }
        });
    });

    describe('singleton behaviour', function () {
        it('returns the same provider on repeated require', function () {
            interceptDtraceProvider(function () {
                throw new Error('no dtrace');
            });
            var a = require('../lib/dtrace.js');
            var b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('does not re-create provider on repeated require', function () {
            var createStub = sinon.stub().returns(makeMockProvider());
            interceptDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
            require('../lib/dtrace.js');
            require('../lib/dtrace.js');
            assert.strictEqual(createStub.callCount, 1);
        });
    });
});
