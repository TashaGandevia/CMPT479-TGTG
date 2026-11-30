'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    var originalLoad = Module._load;

    function loadFresh(dtraceBehavior) {
        delete require.cache[DTRACE_PATH];
        Module._load = function (request) {
            if (request === 'dtrace-provider') {
                return dtraceBehavior();
            }
            return originalLoad.apply(this, arguments);
        };
        try {
            return require('../lib/dtrace.js');
        } finally {
            Module._load = originalLoad;
        }
    }

    function makeFakeDtrace() {
        var probeObjs = [];
        var provider = {
            addProbe: sinon.spy(function () {
                var p = { fire: sinon.spy() };
                probeObjs.push(p);
                return p;
            }),
            enable: sinon.spy()
        };
        var dtrace = {
            createDTraceProvider: sinon.spy(function () {
                return provider;
            })
        };
        return { dtrace: dtrace, provider: provider, probes: probeObjs };
    }

    afterEach(function () {
        Module._load = originalLoad;
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates a provider named restify', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.strictEqual(
                fake.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(provider, fake.provider);
        });

        it('adds each probe with its name first and stores it', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fake.provider.addProbe.callCount, names.length);

            fake.provider.addProbe.args.forEach(function (args, i) {
                assert.strictEqual(args[0], names[i]);
                assert.strictEqual(
                    provider._rstfy_probes[names[i]],
                    fake.probes[i]
                );
            });
        });

        it('includes the standard restify probes', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (name) {
                    assert.ok(
                        provider._rstfy_probes[name],
                        'missing probe ' + name
                    );
                });
        });

        it('enables the provider exactly once', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('enables after all probes have been added', function () {
            var fake = makeFakeDtrace();
            loadFresh(function () {
                return fake.dtrace;
            });
            assert.ok(
                fake.provider.enable.calledAfter(
                    fake.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function that increments from 1', function () {
            var fake = makeFakeDtrace();
            var provider = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        function loadFallback() {
            return loadFresh(function () {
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

        it('stub addProbe returns an object with fire()', function () {
            var provider = loadFallback();
            var p = provider.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.doesNotThrow(function () {
                p.fire();
            });
        });

        it('registers all probes with fire functions', function () {
            var provider = loadFallback();
            var names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            ['route-start', 'handler-start', 'handler-done', 'route-done']
                .forEach(function (name) {
                    assert.ok(names.indexOf(name) !== -1);
                });
            names.forEach(function (n) {
                assert.strictEqual(
                    typeof provider._rstfy_probes[n].fire,
                    'function'
                );
            });
        });

        it('stub enable and disable are callable', function () {
            var provider = loadFallback();
            assert.doesNotThrow(function () {
                provider.enable();
                provider.disable();
                provider.removeProbe('x');
                provider.fire();
            });
        });

        it('nextId increments sequentially', function () {
            var provider = loadFallback();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('when dtrace-provider.createDTraceProvider throws', function () {
        it('falls back to the stub provider', function () {
            var provider = loadFresh(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(provider._rstfy_probes['route-start']);
        });
    });

    describe('static (singleton) behaviour', function () {
        it('returns the same provider on repeated require', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            var second = require('../lib/dtrace.js');
            assert.strictEqual(first, second);
            assert.ok(fake.dtrace.createDTraceProvider.calledOnce);
            assert.ok(fake.provider.enable.calledOnce);
        });

        it('shares nextId counter across requires', function () {
            var fake = makeFakeDtrace();
            var first = loadFresh(function () {
                return fake.dtrace;
            });
            assert.strictEqual(first.nextId(), 1);
            assert.strictEqual(require('../lib/dtrace.js').nextId(), 2);
        });
    });
});
