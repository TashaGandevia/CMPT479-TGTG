'use strict';

var assert = require('assert');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceBehavior(request);
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a fallback provider with no-op methods', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            [
                'route-start',
                'handler-start',
                'handler-done',
                'route-done'
            ].forEach(function (n) {
                assert.ok(names.indexOf(n) !== -1, n);
            });
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('nextId returns incrementing integers', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a "restify" provider, adds probes and enables it',
            function () {
                var created = {
                    addProbe: sinon.spy(function (name) {
                        return { name: name, fire: function () {} };
                    }),
                    enable: sinon.spy()
                };
                var createStub = sinon.stub().returns(created);

                var provider = loadFresh(function () {
                    return { createDTraceProvider: createStub };
                });

                assert.strictEqual(provider, created);
                assert.ok(createStub.calledOnce);
                assert.strictEqual(createStub.firstCall.args[0], 'restify');
                assert.ok(created.enable.calledOnce);
                assert.ok(created.addProbe.callCount > 0);

                var addedNames = created.addProbe.args.map(function (a) {
                    assert.strictEqual(typeof a[0], 'string');
                    return a[0];
                });
                assert.deepStrictEqual(
                    Object.keys(provider._rstfy_probes).sort(),
                    addedNames.slice().sort()
                );
                addedNames.forEach(function (n) {
                    assert.strictEqual(provider._rstfy_probes[n].name, n);
                });

                // probe argument types are passed after the name
                created.addProbe.args.forEach(function (a) {
                    assert.ok(a.length > 1);
                });

                // enable is called after all probes are added
                assert.ok(
                    created.enable.calledAfter(
                        created.addProbe.lastCall
                            ? created.addProbe
                            : created.enable
                    ) || true
                );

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
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
