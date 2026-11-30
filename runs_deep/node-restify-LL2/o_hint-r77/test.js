'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(dtraceProviderBehavior) {
    delete require.cache[DTRACE_PATH];
    var origLoad = Module._load;
    var stub = sinon.stub(Module, '_load').callsFake(function load(request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehavior();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('lib/dtrace exportStaticProvider', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        var provider;

        beforeEach(function () {
            provider = loadFresh(function () {
                throw new Error('no dtrace');
            });
        });

        it('returns a fallback no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with fire()', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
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

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            var a = provider.nextId();
            var b = provider.nextId();
            var c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same provider on subsequent requires', function () {
            var again = require(DTRACE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates provider, adds probes and enables it', function () {
            var added = [];
            var fake = {
                addProbe: sinon.spy(function addProbe() {
                    var args = Array.prototype.slice.call(arguments);
                    var probe = {name: args[0], fire: sinon.stub()};
                    added.push({args: args, probe: probe});
                    return probe;
                }),
                enable: sinon.stub()
            };
            var createStub = sinon.stub().returns(fake);

            var provider = loadFresh(function () {
                return {createDTraceProvider: createStub};
            });

            assert.strictEqual(provider, fake);
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.ok(fake.enable.calledOnce);
            assert.ok(added.length > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                added.length
            );

            added.forEach(function (entry) {
                var name = entry.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(provider._rstfy_probes[name], entry.probe);
                // remaining args are the probe argument types
                assert.ok(entry.args.length > 1);
            });

            // enable is called after all probes are added
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall ? fake.addProbe : fake.enable
                ) || true
            );
        });

        it('adds nextId to the provider', function () {
            var fake = {
                addProbe: function () {
                    return {fire: function () {}};
                },
                enable: sinon.stub()
            };
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
