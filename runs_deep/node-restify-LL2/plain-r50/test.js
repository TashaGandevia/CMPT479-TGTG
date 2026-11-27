const assert = require('assert');
const Module = require('module');
const path = require('path');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    const modulePath = path.resolve(__dirname, '../lib/dtrace.js');
    const originalLoad = Module._load;

    function loadWith(dtraceBehavior) {
        delete require.cache[modulePath];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require(modulePath);
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeDtrace() {
        const state = {
            addProbeCalls: [],
            enableCalls: 0,
            createdWith: [],
            probes: {}
        };
        const provider = {
            addProbe: function () {
                const args = Array.prototype.slice.call(arguments);
                state.addProbeCalls.push(args);
                const probe = { fire: function () {}, name: args[0] };
                state.probes[args[0]] = probe;
                return probe;
            },
            enable: function () {
                state.enableCalls++;
            }
        };
        state.provider = provider;
        state.module = {
            createDTraceProvider: function (name) {
                state.createdWith.push(name);
                return provider;
            }
        };
        return state;
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[modulePath];
    });

    describe('with dtrace-provider available', function () {
        it('creates a provider named "restify" and returns it', function () {
            const fake = makeFakeDtrace();
            const provider = loadWith(function () {
                return fake.module;
            });

            assert.deepStrictEqual(fake.createdWith, ['restify']);
            assert.strictEqual(provider, fake.provider);
        });

        it('registers every probe via addProbe with name first', function () {
            const fake = makeFakeDtrace();
            const provider = loadWith(function () {
                return fake.module;
            });

            assert.ok(fake.addProbeCalls.length > 0);
            fake.addProbeCalls.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                args.slice(1).forEach(function (a) {
                    assert.strictEqual(typeof a, 'string');
                });
            });

            const names = fake.addProbeCalls.map(function (a) {
                return a[0];
            });
            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            const fake = makeFakeDtrace();
            const provider = loadWith(function () {
                return fake.module;
            });

            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(
                    provider._rstfy_probes[name],
                    fake.probes[name]
                );
            });
        });

        it('enables the provider exactly once, after probes are added', function () {
            const fake = makeFakeDtrace();
            const order = [];
            const origAdd = fake.provider.addProbe;
            const origEnable = fake.provider.enable;
            fake.provider.addProbe = function () {
                order.push('add');
                return origAdd.apply(this, arguments);
            };
            fake.provider.enable = function () {
                order.push('enable');
                return origEnable.apply(this, arguments);
            };
            loadWith(function () {
                return fake.module;
            });

            assert.strictEqual(fake.enableCalls, 1);
            assert.strictEqual(order[order.length - 1], 'enable');
            assert.strictEqual(
                order.filter(function (x) {
                    return x === 'enable';
                }).length,
                1
            );
        });

        it('adds a nextId function to the provider', function () {
            const fake = makeFakeDtrace();
            const provider = loadWith(function () {
                return fake.module;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadWith(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('returns a stub provider with the expected methods', function () {
            const provider = loadFallback();
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable'].forEach(
                function (m) {
                    assert.strictEqual(typeof provider[m], 'function', m);
                }
            );
        });

        it('stub methods do not throw', function () {
            const provider = loadFallback();
            assert.doesNotThrow(function () {
                provider.fire();
                provider.enable();
                provider.removeProbe();
                provider.disable();
            });
        });

        it('stub addProbe returns an object with a fire function', function () {
            const provider = loadFallback();
            const probe = provider.addProbe('x', 'int');
            assert.strictEqual(typeof probe, 'object');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with probes having fire()', function () {
            const provider = loadFallback();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('includes the known restify probes', function () {
            const provider = loadFallback();
            [
                'route-start',
                'handler-start',
                'handler-done',
                'route-done'
            ].forEach(function (n) {
                assert.ok(
                    provider._rstfy_probes[n],
                    'missing probe ' + n
                );
            });
        });
    });

    describe('nextId', function () {
        it('returns sequentially increasing integers starting at 1', function () {
            const provider = loadWith(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('keeps independent counters across fresh module loads', function () {
            const p1 = loadWith(function () {
                throw new Error('no dtrace');
            });
            p1.nextId();
            p1.nextId();
            const p2 = loadWith(function () {
                throw new Error('no dtrace');
            });
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            const first = loadWith(function () {
                throw new Error('no dtrace');
            });
            const second = require(modulePath);
            assert.strictEqual(first, second);
        });

        it('does not re-create the provider on repeated require', function () {
            const fake = makeFakeDtrace();
            loadWith(function () {
                return fake.module;
            });
            require(modulePath);
            require(modulePath);
            assert.strictEqual(fake.createdWith.length, 1);
            assert.strictEqual(fake.enableCalls, 1);
        });
    });
});
