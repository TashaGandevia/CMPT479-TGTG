'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshLoad() {
    delete require.cache[DTRACE_PATH];
    return require('../lib/dtrace.js');
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var loadStub;
    var origLoad = Module._load;

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load', function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a no-op fallback provider', function () {
            var p = freshLoad();
            assert.strictEqual(typeof p, 'object');
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof p[name], 'function', name);
                }
            );
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.enable(), undefined);
        });

        it('fallback addProbe returns a probe with fire()', function () {
            var p = freshLoad();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var p = freshLoad();
            assert.ok(p._rstfy_probes);
            var keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof p._rstfy_probes[k].fire, 'function');
            });
        });

        it('adds nextId that increments from 1', function () {
            var p = freshLoad();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var p1 = freshLoad();
            var p2 = require('../lib/dtrace.js');
            assert.strictEqual(p1, p2);
            assert.strictEqual(p1.nextId(), 1);
            assert.strictEqual(p2.nextId(), 2);
        });

        it('fresh loads have independent ID counters', function () {
            var p1 = freshLoad();
            p1.nextId();
            p1.nextId();
            var p2 = freshLoad();
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var created;

        beforeEach(function () {
            created = {};
            fake = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy(),
                fire: function () {},
                removeProbe: function () {},
                disable: function () {}
            };
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: sinon.spy(function (name) {
                        created.name = name;
                        return fake;
                    })
                };
            });
        });

        it('creates a provider named restify and returns it', function () {
            var p = freshLoad();
            assert.strictEqual(p, fake);
            assert.strictEqual(created.name, 'restify');
        });

        it('adds each probe with its name first and enables once', function () {
            var p = freshLoad();
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(fake.enable.callCount, 1);

            var names = fake.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                a.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
                return a[0];
            });

            assert.deepStrictEqual(
                Object.keys(p._rstfy_probes).sort(),
                names.slice().sort()
            );
            fake.addProbe.args.forEach(function (a, i) {
                assert.strictEqual(
                    p._rstfy_probes[a[0]],
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('calls addProbe with the provider as this', function () {
            freshLoad();
            assert.ok(fake.addProbe.alwaysCalledOn(fake));
        });

        it('enable is called after all probes are added', function () {
            freshLoad();
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe.getCall(fake.addProbe.callCount - 1)
                        : fake.addProbe
                )
            );
        });

        it('does not re-initialize on cached require', function () {
            var p = freshLoad();
            var count = fake.addProbe.callCount;
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, p);
            assert.strictEqual(fake.addProbe.callCount, count);
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('attaches a working nextId', function () {
            var p = freshLoad();
            var a = p.nextId();
            var b = p.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });
});
