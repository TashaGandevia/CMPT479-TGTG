'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var originalLoad;
    var dtraceBehavior;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    beforeEach(function () {
        originalLoad = Module._load;
        dtraceBehavior = null;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        };
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        var provider;
        var createStub;

        beforeEach(function () {
            provider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(provider);
            dtraceBehavior = function () {
                return { createDTraceProvider: createStub };
            };
        });

        it('creates provider named restify and returns it', function () {
            var exported = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(exported, provider);
        });

        it('registers every probe and stores results in _rstfy_probes',
            function () {
            var exported = freshRequire();
            assert.ok(provider.addProbe.callCount > 0);
            var names = [];
            provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                names.push(args[0]);
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
            assert.deepStrictEqual(
                Object.keys(exported._rstfy_probes).sort(),
                names.slice().sort()
            );
            provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(exported._rstfy_probes[args[0]],
                    provider.addProbe.returnValues[i]);
            });
        });

        it('enables the provider once, after adding probes', function () {
            freshRequire();
            assert.ok(provider.enable.calledOnce);
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall ?
                    provider.addProbe : provider.enable));
        });

        it('adds nextId which returns incrementing ids', function () {
            var exported = freshRequire();
            assert.strictEqual(typeof exported.nextId, 'function');
            var a = exported.nextId();
            var b = exported.nextId();
            var c = exported.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same cached provider on repeated require',
            function () {
            var first = freshRequire();
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(createStub.calledOnce);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        beforeEach(function () {
            dtraceBehavior = function () {
                throw new Error('Cannot find module dtrace-provider');
            };
        });

        it('falls back to a no-op provider', function () {
            var exported = freshRequire();
            assert.ok(exported);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof exported[m], 'function', m);
            });
            assert.strictEqual(exported.fire(), undefined);
            assert.strictEqual(exported.disable(), undefined);
            assert.strictEqual(exported.removeProbe(), undefined);
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var exported = freshRequire();
            var keys = Object.keys(exported._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                var probe = exported._rstfy_probes[k];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.strictEqual(probe.fire(), undefined);
            });
        });

        it('fallback addProbe returns an object with fire', function () {
            var exported = freshRequire();
            var p = exported.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
        });

        it('nextId increments starting at 1', function () {
            var exported = freshRequire();
            assert.strictEqual(exported.nextId(), 1);
            assert.strictEqual(exported.nextId(), 2);
        });

        it('fresh module load resets the id counter', function () {
            var first = freshRequire();
            first.nextId();
            first.nextId();
            var second = freshRequire();
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
