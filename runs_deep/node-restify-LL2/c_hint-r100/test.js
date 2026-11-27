const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;
    let savedCache;

    function loadFresh(dtraceBehaviour) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehaviour();
            }
            return originalLoad.apply(this, arguments);
        };
        return require(DTRACE_PATH);
    }

    function makeFakeDtrace() {
        const probes = [];
        const provider = {
            addProbe: sinon.spy(function () {
                const probe = { fire: sinon.spy(), args: [].slice.call(arguments) };
                probes.push(probe);
                return probe;
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            fire: sinon.spy(),
            removeProbe: sinon.spy()
        };
        const dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probes };
    }

    beforeEach(function () {
        originalLoad = Module._load;
        savedCache = require.cache[DTRACE_PATH];
    });

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
        if (savedCache) {
            require.cache[DTRACE_PATH] = savedCache;
        }
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });

            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, fake.provider);
        });

        it('registers every probe with its name as first argument', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });

            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(names.indexOf(args[0]) !== -1);
                assert.ok(args.length > 1, 'probe has argument types');
            });

            names.forEach(function (name, i) {
                assert.ok(result._rstfy_probes[name]);
                assert.strictEqual(
                    typeof result._rstfy_probes[name].fire,
                    'function'
                );
            });
        });

        it('stores the probes returned by addProbe', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });
            const stored = Object.keys(result._rstfy_probes).map(function (k) {
                return result._rstfy_probes[k];
            });
            assert.deepStrictEqual(stored, fake.probes);
        });

        it('enables the provider exactly once, after adding probes', function () {
            const fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledOnce);
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            const fake = makeFakeDtrace();
            const result = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a no-op provider', function () {
            const result = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof result[m], 'function', m);
                }
            );
            assert.strictEqual(result.fire(), undefined);
            assert.strictEqual(result.enable(), undefined);
            assert.strictEqual(result.removeProbe(), undefined);
            assert.strictEqual(result.disable(), undefined);
        });

        it('addProbe returns an object with a no-op fire', function () {
            const result = loadFallback();
            const probe = result.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('populates _rstfy_probes with fallback probes', function () {
            const result = loadFallback();
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
            });
        });

        it('adds a working nextId', function () {
            const result = loadFallback();
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('nextId', function () {
        it('returns sequential increasing ids starting at 1', function () {
            const result = loadFresh(function () {
                throw new Error('nope');
            });
            assert.strictEqual(result.nextId(), 1);
            assert.strictEqual(result.nextId(), 2);
            assert.strictEqual(result.nextId(), 3);
        });

        it('resets the counter when the module is freshly loaded', function () {
            const a = loadFresh(function () {
                throw new Error('nope');
            });
            a.nextId();
            a.nextId();
            const b = loadFresh(function () {
                throw new Error('nope');
            });
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadFresh(function () {
                throw new Error('nope');
            });
            const second = require(DTRACE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(second.nextId(), 2);
        });

        it('does not re-add probes on repeated require', function () {
            const fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            const count = fake.provider.addProbe.callCount;
            require(DTRACE_PATH);
            assert.strictEqual(fake.provider.addProbe.callCount, count);
            assert.ok(fake.provider.enable.calledOnce);
        });
    });
});
