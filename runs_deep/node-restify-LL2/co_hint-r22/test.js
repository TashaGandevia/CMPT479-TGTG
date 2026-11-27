'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var origLoad = Module._load;
    var savedCache;

    function freshLoad(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return origLoad.apply(this, arguments);
        };
        try {
            return require(DTRACE_PATH);
        } finally {
            Module._load = origLoad;
        }
    }

    function makeFakeProvider() {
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
        return provider;
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = origLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('with dtrace-provider available', function () {
        it('creates provider named restify and enables it once', function () {
            var fake = makeFakeProvider();
            var create = sinon.spy(function () {
                return fake;
            });
            var result = freshLoad(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(result, fake);
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            var fake = makeFakeProvider();
            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            var names = Object.keys(result._rstfy_probes);
            assert.strictEqual(names.length, fake.addProbe.callCount);
            fake.addProbe.getCalls().forEach(function (call, i) {
                var name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.ok(names.indexOf(name) !== -1);
                assert.strictEqual(result._rstfy_probes[name],
                    call.returnValue);
                assert.ok(call.args.length > 1);
                assert.strictEqual(call.thisValue, fake);
            });
            // enable is called after probes are added
            assert.ok(fake.enable.calledAfter(fake.addProbe.lastCall));
        });

        it('includes the route-start probe', function () {
            var fake = makeFakeProvider();
            var result = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.ok(result._rstfy_probes['route-start']);
        });
    });

    describe('with dtrace-provider unavailable', function () {
        function loadFallback() {
            return freshLoad(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider', function () {
            var p = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (k) {
                    assert.strictEqual(typeof p[k], 'function');
                }
            );
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
            assert.strictEqual(p.removeProbe(), undefined);
            assert.strictEqual(p.disable(), undefined);
        });

        it('populates _rstfy_probes with objects having fire', function () {
            var p = loadFallback();
            var names = Object.keys(p._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof p._rstfy_probes[n].fire,
                    'function');
                assert.doesNotThrow(function () {
                    p._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('addProbe returns a new probe with fire', function () {
            var p = loadFallback();
            var probe = p.addProbe('x', 'int');
            assert.strictEqual(typeof probe.fire, 'function');
        });
    });

    describe('nextId', function () {
        it('returns incrementing ids starting at 1', function () {
            var p = freshLoad(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('keeps independent counters per fresh load', function () {
            var a = freshLoad(function () {
                throw new Error('no dtrace');
            });
            a.nextId();
            a.nextId();
            var b = freshLoad(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(b.nextId(), 1);
        });

        it('is added to a dtrace-provider provider too', function () {
            var fake = makeFakeProvider();
            var p = freshLoad(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var first = freshLoad(function () {
                throw new Error('no dtrace');
            });
            var second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
