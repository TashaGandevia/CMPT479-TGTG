const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let sandbox;
    let originalLoad;
    let savedCache;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        sandbox.restore();
        sandbox = sinon.createSandbox();
        sandbox.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior(request);
            }
            return originalLoad.apply(this, arguments);
        });
        return require('../lib/dtrace.js');
    }

    function makeFakeProvider() {
        const provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy() };
            }),
            enable: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        sandbox = sinon.createSandbox();
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        sandbox.restore();
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('with dtrace-provider available', function () {
        it('creates provider named restify and enables it', function () {
            const fake = makeFakeProvider();
            const create = sinon.spy(function () {
                return fake;
            });
            const result = loadFresh(function () {
                return { createDTraceProvider: create };
            });

            assert.strictEqual(result, fake);
            assert.strictEqual(create.callCount, 1);
            assert.strictEqual(create.firstCall.args[0], 'restify');
            assert.strictEqual(fake.enable.callCount, 1);
        });

        it('registers every probe and stores them in _rstfy_probes', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });

            assert.ok(fake.addProbe.callCount > 0);
            const names = fake.addProbe.getCalls().map(function (c) {
                return c.args[0];
            });
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (n) {
                    assert.ok(names.indexOf(n) !== -1, 'missing probe ' + n);
                });

            assert.deepStrictEqual(
                Object.keys(result._rstfy_probes).sort(),
                names.slice().sort()
            );
            fake.addProbe.getCalls().forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.strictEqual(
                    result._rstfy_probes[c.args[0]],
                    c.returnValue
                );
            });
        });

        it('enables after adding all probes', function () {
            const fake = makeFakeProvider();
            loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.ok(
                fake.enable.calledAfter(
                    fake.addProbe.lastCall
                        ? fake.addProbe
                        : fake.addProbe
                )
            );
        });

        it('adds nextId that returns incrementing ids starting at 1', function () {
            const fake = makeFakeProvider();
            const result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            assert.strictEqual(typeof result.nextId, 'function');
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('falls back to a no-op provider', function () {
            const result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                });
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('no-op addProbe returns a probe with fire', function () {
            const result = loadFallback();
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const result = loadFallback();
            const keys = Object.keys(result._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(typeof result._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('provides nextId', function () {
            const result = loadFallback();
            const a = result.nextId();
            const b = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
        });
    });

    describe('when createDTraceProvider throws', function () {
        it('falls back to the no-op provider', function () {
            const result = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });

    describe('static behaviour', function () {
        it('returns the same provider on repeated require', function () {
            const fake = makeFakeProvider();
            const first = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        return fake;
                    }
                };
            });
            const second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.strictEqual(fake.enable.callCount, 1);
        });
    });
});
