'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var savedCache;

    function freshRequire(dtraceProviderImpl) {
        delete require.cache[DTRACE_PATH];
        var origLoad = loadStub.wrappedMethod;
        loadStub.callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceProviderImpl();
            }
            return origLoad.apply(this, arguments);
        });
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load');
    });

    afterEach(function () {
        loadStub.restore();
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    it('uses dtrace-provider when available and registers probes', function () {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy()
        };
        var createStub = sinon.stub().returns(provider);

        var result = freshRequire(function () {
            return { createDTraceProvider: createStub };
        });

        assert.strictEqual(result, provider);
        assert.ok(createStub.calledOnce);
        assert.strictEqual(createStub.firstCall.args[0], 'restify');
        assert.ok(provider.addProbe.callCount > 0);
        assert.ok(provider.enable.calledOnce);

        var names = provider.addProbe.args.map(function (a) {
            return a[0];
        });
        assert.ok(names.indexOf('route-start') !== -1);
        assert.deepStrictEqual(
            Object.keys(result._rstfy_probes).sort(),
            names.slice().sort()
        );
        names.forEach(function (n) {
            assert.strictEqual(result._rstfy_probes[n].name, n);
        });
        // enable is called after all probes are added
        assert.ok(provider.enable.calledAfter(provider.addProbe));
    });

    it('falls back to a no-op provider when dtrace-provider throws', function () {
        var result = freshRequire(function () {
            throw new Error('Cannot find module dtrace-provider');
        });

        ['fire', 'enable', 'addProbe', 'removeProbe', 'disable', 'nextId']
            .forEach(function (fn) {
                assert.strictEqual(typeof result[fn], 'function', fn);
            });
        assert.ok(Object.keys(result._rstfy_probes).length > 0);
        assert.ok(result._rstfy_probes['route-start']);
        assert.strictEqual(
            typeof result._rstfy_probes['route-start'].fire,
            'function'
        );
        // no-ops must not throw
        result._rstfy_probes['route-start'].fire(function () {});
        result.fire();
        result.enable();
        result.disable();
        result.removeProbe();
    });

    it('falls back when createDTraceProvider throws', function () {
        var result = freshRequire(function () {
            return {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
        });
        assert.strictEqual(typeof result.addProbe, 'function');
        assert.ok(result._rstfy_probes['route-start']);
    });

    it('nextId returns sequential increasing integers', function () {
        var result = freshRequire(function () {
            throw new Error('no dtrace');
        });
        var a = result.nextId();
        var b = result.nextId();
        var c = result.nextId();
        assert.strictEqual(a, 1);
        assert.strictEqual(b, 2);
        assert.strictEqual(c, 3);
    });

    it('returns the same provider singleton on repeated require', function () {
        var first = freshRequire(function () {
            throw new Error('no dtrace');
        });
        var second = require('../lib/dtrace.js');
        assert.strictEqual(first, second);
        var id = first.nextId();
        assert.strictEqual(second.nextId(), id + 1);
    });
});
