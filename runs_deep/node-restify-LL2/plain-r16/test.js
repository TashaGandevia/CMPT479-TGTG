const assert = require('assert');
const Module = require('module');
const path = require('path');

const MODULE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    let originalLoad;

    function loadWith(dtraceBehavior) {
        delete require.cache[MODULE_PATH];
        originalLoad = Module._load;
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(MODULE_PATH);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFake() {
        const fake = {
            created: [],
            added: [],
            enableCalls: 0,
            provider: null
        };
        fake.provider = {
            addProbe: function () {
                const args = Array.prototype.slice.call(arguments);
                fake.added.push(args);
                return { name: args[0], fire: function () {} };
            },
            enable: function () {
                fake.enableCalls++;
            },
            fire: function () {},
            removeProbe: function () {},
            disable: function () {}
        };
        fake.module = {
            createDTraceProvider: function (name) {
                fake.created.push(name);
                return fake.provider;
            }
        };
        return fake;
    }

    afterEach(function () {
        if (originalLoad) {
            Module._load = originalLoad;
        }
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('returns a stub provider with the expected methods', function () {
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('registers probes in _rstfy_probes, each with a fire function',
            function () {
                assert.strictEqual(typeof provider._rstfy_probes, 'object');
                const names = Object.keys(provider._rstfy_probes);
                assert.ok(names.length > 0);
                names.forEach(function (n) {
                    assert.strictEqual(
                        typeof provider._rstfy_probes[n].fire,
                        'function'
                    );
                    assert.doesNotThrow(function () {
                        provider._rstfy_probes[n].fire();
                    });
                });
            });

        it('stub addProbe returns an object with fire', function () {
            const p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('adds a nextId function that increments from 1', function () {
            assert.strictEqual(typeof provider.nextId, 'function');
            const a = provider.nextId();
            const b = provider.nextId();
            const c = provider.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('returns the same object on repeated require (cached)', function () {
            const again = require(MODULE_PATH);
            assert.strictEqual(again, provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fake;
        let provider;

        beforeEach(function () {
            fake = makeFake();
            provider = loadWith(function () {
                return fake.module;
            });
        });

        it('creates a provider named "restify"', function () {
            assert.deepStrictEqual(fake.created, ['restify']);
            assert.strictEqual(provider, fake.provider);
        });

        it('adds every probe with its name as the first argument', function () {
            assert.ok(fake.added.length > 0);
            fake.added.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1, 'probe types follow the name');
                args.slice(1).forEach(function (t) {
                    assert.strictEqual(typeof t, 'string');
                });
            });
        });

        it('stores each created probe in _rstfy_probes by name', function () {
            const names = fake.added.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });
        });

        it('enables the provider exactly once', function () {
            assert.strictEqual(fake.enableCalls, 1);
        });

        it('attaches a working nextId', function () {
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-initialize on repeated require', function () {
            const again = require(MODULE_PATH);
            assert.strictEqual(again, provider);
            assert.strictEqual(fake.created.length, 1);
            assert.strictEqual(fake.enableCalls, 1);
        });
    });
});
