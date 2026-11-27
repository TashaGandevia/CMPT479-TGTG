const assert = require('assert');
const Module = require('module');
const path = require('path');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function mockDtraceProvider(impl) {
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return originalLoad.apply(this, arguments);
        };
    }

    beforeEach(function () {
        originalLoad = Module._load;
        delete require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        sinon.restore();
    });

    describe('with a working dtrace-provider', function () {
        let fakeProvider;
        let createStub;

        beforeEach(function () {
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { fire: sinon.spy() };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            mockDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates the provider named "restify" and returns it', function () {
            const provider = freshRequire();
            assert.strictEqual(createStub.callCount, 1);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            const provider = freshRequire();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1);
            });
        });

        it('stores the probes returned by addProbe in _rstfy_probes', function () {
            const provider = freshRequire();
            fakeProvider.addProbe.args.forEach(function (args, i) {
                const result = fakeProvider.addProbe.returnValues[i];
                assert.strictEqual(provider._rstfy_probes[args[0]], result);
            });
        });

        it('enables the provider exactly once', function () {
            freshRequire();
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            freshRequire();
            const lastAdd = fakeProvider.addProbe.lastCall;
            assert.ok(fakeProvider.enable.calledAfter(lastAdd));
        });

        it('adds a nextId function to the provider', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
        });

        it('returns the same provider on repeated require (cached)', function () {
            const a = freshRequire();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
            assert.strictEqual(createStub.callCount, 1);
        });
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('falls back to a no-op provider', function () {
            const provider = freshRequire();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (fn) {
                    assert.strictEqual(typeof provider[fn], 'function', fn);
                }
            );
            assert.doesNotThrow(function () {
                provider.fire();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('fallback addProbe returns an object with a no-op fire', function () {
            const provider = freshRequire();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with firable probes', function () {
            const provider = freshRequire();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    provider._rstfy_probes[n].fire(function () {
                        return [];
                    });
                });
            });
        });

        it('still defines nextId', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('nextId', function () {
        beforeEach(function () {
            mockDtraceProvider(function () {
                throw new Error('no dtrace');
            });
        });

        it('starts at 1 and increments by one', function () {
            const provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns unique increasing integers', function () {
            const provider = freshRequire();
            let prev = provider.nextId();
            for (let i = 0; i < 100; i++) {
                const next = provider.nextId();
                assert.strictEqual(next, prev + 1);
                prev = next;
            }
        });

        it('keeps counter state across requires of the cached module', function () {
            const provider = freshRequire();
            provider.nextId();
            const again = require('../lib/dtrace.js');
            assert.strictEqual(again.nextId(), 2);
        });

        it('has independent counters for freshly loaded modules', function () {
            const first = freshRequire();
            first.nextId();
            first.nextId();
            const second = freshRequire();
            assert.notStrictEqual(first, second);
            assert.strictEqual(second.nextId(), 1);
        });
    });
});
