'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad = Module._load;
    var savedCache;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour(request);
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeDtrace() {
        var probes = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy(), name: arguments[0] };
                probes.push(p);
                return p;
            }),
            enable: sinon.spy(),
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
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    it('creates provider named restify using dtrace-provider', function () {
        var fake = makeFakeDtrace();
        var result = loadFresh(function () {
            return fake.dtrace;
        });
        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        assert.strictEqual(
            fake.dtrace.createDTraceProvider.firstCall.args[0],
            'restify'
        );
        assert.strictEqual(result, fake.provider);
    });

    it('adds every probe with its name first and enables provider', function () {
        var fake = makeFakeDtrace();
        var result = loadFresh(function () {
            return fake.dtrace;
        });
        assert.ok(fake.provider.addProbe.callCount > 0);
        assert.strictEqual(fake.provider.enable.callCount, 1);
        assert.ok(fake.provider.enable.calledAfter(fake.provider.addProbe));

        fake.provider.addProbe.getCalls().forEach(function (call) {
            var name = call.args[0];
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
            assert.strictEqual(call.thisValue, fake.provider);
            assert.ok(result._rstfy_probes.hasOwnProperty(name));
            assert.strictEqual(
                result._rstfy_probes[name],
                fake.probes[
                    fake.provider.addProbe.getCalls().indexOf(call)
                ]
            );
        });
        assert.strictEqual(
            Object.keys(result._rstfy_probes).length,
            fake.provider.addProbe.callCount
        );
    });

    it('falls back to a no-op provider when dtrace-provider fails', function () {
        var result = loadFresh(function () {
            throw new Error('Cannot find module');
        });
        ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
            function (m) {
                assert.strictEqual(typeof result[m], 'function');
            }
        );
        var keys = Object.keys(result._rstfy_probes);
        assert.ok(keys.length > 0);
        keys.forEach(function (k) {
            assert.strictEqual(typeof result._rstfy_probes[k].fire, 'function');
            assert.doesNotThrow(function () {
                result._rstfy_probes[k].fire();
            });
        });
        assert.doesNotThrow(function () {
            result.fire();
            result.enable();
            result.disable();
            result.removeProbe();
        });
    });

    it('fallback addProbe returns an object with a fire function', function () {
        var result = loadFresh(function () {
            throw new Error('nope');
        });
        var p = result.addProbe('x', 'int');
        assert.strictEqual(typeof p.fire, 'function');
        assert.strictEqual(p.fire(), undefined);
    });

    it('falls back when createDTraceProvider throws', function () {
        var result = loadFresh(function () {
            return {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
        });
        assert.strictEqual(typeof result.addProbe, 'function');
        assert.ok(result._rstfy_probes);
        assert.strictEqual(typeof result.nextId, 'function');
    });

    it('nextId returns sequential increasing integers starting at 1', function () {
        var result = loadFresh(function () {
            throw new Error('nope');
        });
        assert.strictEqual(result.nextId(), 1);
        assert.strictEqual(result.nextId(), 2);
        assert.strictEqual(result.nextId(), 3);
    });

    it('nextId counter is independent per fresh module load', function () {
        var a = loadFresh(function () {
            throw new Error('nope');
        });
        a.nextId();
        a.nextId();
        var b = loadFresh(function () {
            throw new Error('nope');
        });
        assert.strictEqual(b.nextId(), 1);
    });

    it('is a singleton across repeated requires', function () {
        var first = loadFresh(function () {
            throw new Error('nope');
        });
        var second = require(DTRACE_PATH);
        assert.strictEqual(first, second);
        assert.strictEqual(first.nextId(), 1);
        assert.strictEqual(second.nextId(), 2);
    });

    it('does not call dtrace-provider again on second require', function () {
        var fake = makeFakeDtrace();
        loadFresh(function () {
            return fake.dtrace;
        });
        require(DTRACE_PATH);
        assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
        assert.strictEqual(fake.provider.enable.callCount, 1);
    });
});
