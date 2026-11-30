const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let loadStub;
    let savedCache;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(impl) {
        const origLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    beforeEach(function () {
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        } else {
            delete require.cache[DTRACE_PATH];
        }
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
            provider = freshRequire();
        });

        it('exports a fallback no-op provider', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire, 'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let created;

        beforeEach(function () {
            created = {};
            fake = {
                addProbe: sinon.spy(function (name) {
                    const probe = { fire: sinon.stub(), name: name };
                    created[name] = probe;
                    return probe;
                }),
                enable: sinon.stub(),
                fire: sinon.stub(),
                removeProbe: sinon.stub(),
                disable: sinon.stub()
            };
            stubDtraceProvider(function () {
                return {
                    createDTraceProvider: sinon.spy(function (name) {
                        fake.providerName = name;
                        return fake;
                    })
                };
            });
        });

        it('creates the provider named "restify" and returns it', function () {
            const provider = freshRequire();
            assert.strictEqual(provider, fake);
            assert.strictEqual(fake.providerName, 'restify');
        });

        it('adds each probe with its name as first argument', function () {
            const provider = freshRequire();
            assert.ok(fake.addProbe.callCount > 0);
            fake.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });
            assert.strictEqual(
                Object.keys(provider._rstfy_probes).length,
                fake.addProbe.callCount
            );
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            const provider = freshRequire();
            Object.keys(provider._rstfy_probes).forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n], created[n]);
            });
        });

        it('calls enable exactly once, after probes are added', function () {
            freshRequire();
            assert.strictEqual(fake.enable.callCount, 1);
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall.callId !== undefined
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds nextId to the provider', function () {
            const provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const first = freshRequire();
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
