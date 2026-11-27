'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var dtracePath = require.resolve('../lib/dtrace.js');
    var origLoad = Module._load;
    var loadStub;

    function clearCache() {
        delete require.cache[dtracePath];
    }

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function makeFakeProvider() {
        var fake = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return fake;
    }

    beforeEach(clearCache);

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is available', function () {
        var fake;
        var createSpy;
        var provider;

        beforeEach(function () {
            fake = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fake;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
            provider = require('../lib/dtrace.js');
        });

        it('creates the provider named "restify"', function () {
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('exports the provider created by dtrace-provider', function () {
            assert.strictEqual(provider, fake);
        });

        it('adds probes and records them in _rstfy_probes', function () {
            assert.ok(fake.addProbe.callCount > 0);
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
            fake.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(typeof args[0], 'string');
                var probe = provider._rstfy_probes[args[0]];
                assert.ok(probe);
                assert.strictEqual(
                    probe,
                    fake.addProbe.returnValues[i]
                );
            });
        });

        it('enables the provider exactly once, after probes added', function () {
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds a nextId function returning increasing ids from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on subsequent requires (cached)', function () {
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });

    describe('when dtrace-provider fails to load', function () {
        var provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = require('../lib/dtrace.js');
        });

        it('falls back to a no-op provider', function () {
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (name) {
                    assert.strictEqual(typeof provider[name], 'function');
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with fireable probes', function () {
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                var probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
                assert.doesNotThrow(function () {
                    probe.fire(function () {});
                });
            });
        });

        it('provides a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('is cached across requires', function () {
            assert.strictEqual(require('../lib/dtrace.js'), provider);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            var provider = require('../lib/dtrace.js');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });

    describe('fresh module instances', function () {
        it('creates an independent provider and resets ids after cache clear', function () {
            stubDtraceProvider(function () {
                throw new Error('nope');
            });
            var first = require('../lib/dtrace.js');
            first.nextId();
            first.nextId();

            clearCache();
            var second = require('../lib/dtrace.js');
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
