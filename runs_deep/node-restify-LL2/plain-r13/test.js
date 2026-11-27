'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var loadStub;
    var originalLoad = Module._load;

    function freshRequire(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        });
        try {
            return require('../lib/dtrace.js');
        } finally {
            loadStub.restore();
            loadStub = null;
        }
    }

    function makeFakeDtrace() {
        var provider = {
            addProbe: sinon.spy(function (name) {
                return { name: name, fire: function () {} };
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { provider: provider, dtrace: dtrace };
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify and returns it', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });

            assert.strictEqual(fake.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('registers every probe with name first followed by arg types', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });

            assert.ok(fake.provider.addProbe.callCount > 0);
            var names = [];
            fake.provider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length > 1);
                names.push(args[0]);
            });
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (n) {
                    assert.ok(names.indexOf(n) !== -1, 'missing probe ' + n);
                });

            assert.deepStrictEqual(
                Object.keys(provider._rstfy_probes).sort(),
                names.slice().sort()
            );
        });

        it('stores the probe returned by addProbe in _rstfy_probes', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });

            Object.keys(provider._rstfy_probes).forEach(function (name) {
                assert.strictEqual(provider._rstfy_probes[name].name, name);
            });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeDtrace();
            freshRequire(function () {
                return fake.dtrace;
            });
            assert.strictEqual(fake.provider.enable.callCount, 1);
        });

        it('enables after all probes are added', function () {
            var fake = makeFakeDtrace();
            freshRequire(function () {
                return fake.dtrace;
            });
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });
    });

    describe('when dtrace-provider fails to load', function () {
        function loadFallback() {
            return freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        }

        it('does not throw and returns a stub provider', function () {
            var provider = loadFallback();
            assert.ok(provider);
            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable']
                .forEach(function (m) {
                    assert.strictEqual(typeof provider[m], 'function');
                });
        });

        it('stub addProbe returns an object with a fire function', function () {
            var provider = loadFallback();
            var probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('populates _rstfy_probes with stub probes', function () {
            var provider = loadFallback();
            var keys = Object.keys(provider._rstfy_probes);
            assert.ok(keys.length > 0);
            assert.ok(keys.indexOf('route-start') !== -1);
            keys.forEach(function (k) {
                assert.strictEqual(typeof provider._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('stub enable/disable/removeProbe/fire return undefined', function () {
            var provider = loadFallback();
            assert.strictEqual(provider.enable(), undefined);
            assert.strictEqual(provider.disable(), undefined);
            assert.strictEqual(provider.removeProbe(), undefined);
            assert.strictEqual(provider.fire(), undefined);
        });
    });

    describe('nextId', function () {
        it('is added to the provider and returns increasing ids from 1', function () {
            var fake = makeFakeDtrace();
            var provider = freshRequire(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('keeps incrementing monotonically', function () {
            var provider = freshRequire(function () {
                throw new Error('nope');
            });
            var prev = provider.nextId();
            for (var i = 0; i < 1000; i++) {
                var next = provider.nextId();
                assert.strictEqual(next, prev + 1);
                prev = next;
            }
        });

        it('keeps separate counters per fresh module load', function () {
            var p1 = freshRequire(function () {
                throw new Error('nope');
            });
            p1.nextId();
            p1.nextId();
            var p2 = freshRequire(function () {
                throw new Error('nope');
            });
            assert.strictEqual(p2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on repeated require', function () {
            var provider = freshRequire(function () {
                throw new Error('nope');
            });
            var again = require('../lib/dtrace.js');
            assert.strictEqual(again, provider);
        });
    });
});
