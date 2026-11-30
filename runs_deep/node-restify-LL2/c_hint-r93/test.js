'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;
    var savedCacheEntry;
    var loadStub;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
        }
    }

    beforeEach(function () {
        savedCacheEntry = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub && loadStub.restore && Module._load !== originalLoad) {
            loadStub.restore();
        }
        if (savedCacheEntry) {
            require.cache[DTRACE_PATH] = savedCacheEntry;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('stub addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[k].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing integers', function () {
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(typeof a, 'number');
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, a + 2);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;
        var provider;

        beforeEach(function () {
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            created = sinon.spy(function () {
                return fake;
            });
            provider = freshRequire(function () {
                return { createDTraceProvider: created };
            });
        });

        it('creates a provider named restify', function () {
            assert.ok(created.calledOnce);
            assert.strictEqual(created.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fake);
        });

        it('adds each probe with its name first and records it', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                assert.strictEqual(provider._rstfy_probes[args[0]].name,
                    args[0]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            assert.ok(fake.enable.calledOnce);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall ?
                        fake.addProbe.lastCall.proxy || fake.addProbe :
                        fake.addProbe
                )
            );
        });

        it('adds nextId to the provider', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var first = provider.nextId();
            assert.strictEqual(provider.nextId(), first + 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var p1 = freshRequire(function () {
                throw new Error('nope');
            });
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
        });
    });
});
