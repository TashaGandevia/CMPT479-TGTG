'use strict';

const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

/**
 * Freshly load lib/dtrace.js with 'dtrace-provider' replaced by `fake`.
 * If `fake` is an Error, requiring 'dtrace-provider' throws it.
 */
function loadFresh(fake) {
    delete require.cache[MODULE_PATH];
    const origLoad = Module._load;
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            if (fake instanceof Error) {
                throw fake;
            }
            return fake;
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(MODULE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

function makeFakeDtrace() {
    const provider = {
        addProbe: sinon.spy(function addProbe() {
            return { fire: sinon.stub() };
        }),
        enable: sinon.stub(),
        fire: sinon.stub(),
        removeProbe: sinon.stub(),
        disable: sinon.stub()
    };
    const dtrace = {
        createDTraceProvider: sinon.spy(function create() {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider and exports it', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);

            assert.strictEqual(f.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, f.provider);
        });

        it('registers every probe via addProbe with the name first', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);

            const calls = f.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );

            calls.forEach(function (call, i) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(
                    result._rstfy_probes[name],
                    f.provider.addProbe.returnValues[i]
                );
                assert.strictEqual(call.thisValue, f.provider);
            });
        });

        it('enables the provider after adding probes', function () {
            const f = makeFakeDtrace();
            loadFresh(f.dtrace);

            assert.strictEqual(f.provider.enable.callCount, 1);
            assert.ok(
                f.provider.enable.calledAfter(
                    f.provider.addProbe.lastCall
                )
            );
        });

        it('adds a nextId function', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadFresh(new Error('not found'));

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

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadFresh(new Error('not found'));
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const result = loadFresh(new Error('not found'));
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('also throws-through errors from createDTraceProvider into fallback', function () {
            const dtrace = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            const result = loadFresh(dtrace);
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });

    describe('nextId', function () {
        it('returns sequential, increasing integers', function () {
            const result = loadFresh(new Error('not found'));
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, a + 1);
            assert.strictEqual(c, b + 1);
        });

        it('keeps state per loaded module instance', function () {
            const r1 = loadFresh(new Error('x'));
            r1.nextId();
            r1.nextId();
            const r2 = loadFresh(new Error('x'));
            assert.strictEqual(r2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const first = loadFresh(new Error('x'));
            const second = require(MODULE_PATH);
            assert.strictEqual(first, second);
            assert.strictEqual(second.nextId(), first.nextId() - 1 + 1 - 0 === 0 ? 0 : second._rstfy_probes && 1);
        });
    });
});
```

Wait — the last assertion is convoluted and wrong; here is the corrected complete file:

```js
'use strict';

const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const MODULE_PATH = require.resolve('../lib/dtrace.js');

function loadFresh(fake) {
    delete require.cache[MODULE_PATH];
    const origLoad = Module._load;
    Module._load = function load(request) {
        if (request === 'dtrace-provider') {
            if (fake instanceof Error) {
                throw fake;
            }
            return fake;
        }
        return origLoad.apply(this, arguments);
    };
    try {
        return require(MODULE_PATH);
    } finally {
        Module._load = origLoad;
    }
}

function makeFakeDtrace() {
    const provider = {
        addProbe: sinon.spy(function addProbe() {
            return { fire: sinon.stub() };
        }),
        enable: sinon.stub(),
        fire: sinon.stub(),
        removeProbe: sinon.stub(),
        disable: sinon.stub()
    };
    const dtrace = {
        createDTraceProvider: sinon.spy(function create() {
            return provider;
        })
    };
    return { dtrace: dtrace, provider: provider };
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[MODULE_PATH];
    });

    describe('when dtrace-provider is available', function () {
        it('creates the "restify" provider and exports it', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);

            assert.strictEqual(f.dtrace.createDTraceProvider.callCount, 1);
            assert.strictEqual(
                f.dtrace.createDTraceProvider.firstCall.args[0],
                'restify'
            );
            assert.strictEqual(result, f.provider);
        });

        it('registers every probe via addProbe with the name first', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);

            const calls = f.provider.addProbe.getCalls();
            assert.ok(calls.length > 0);
            assert.strictEqual(
                Object.keys(result._rstfy_probes).length,
                calls.length
            );

            calls.forEach(function (call, i) {
                const name = call.args[0];
                assert.strictEqual(typeof name, 'string');
                assert.strictEqual(
                    result._rstfy_probes[name],
                    f.provider.addProbe.returnValues[i]
                );
                assert.strictEqual(call.thisValue, f.provider);
            });
        });

        it('enables the provider after adding probes', function () {
            const f = makeFakeDtrace();
            loadFresh(f.dtrace);

            assert.strictEqual(f.provider.enable.callCount, 1);
            assert.ok(f.provider.enable.calledAfter(f.provider.addProbe.lastCall));
        });

        it('adds a nextId function', function () {
            const f = makeFakeDtrace();
            const result = loadFresh(f.dtrace);
            assert.strictEqual(typeof result.nextId, 'function');
        });
    });

    describe('when dtrace-provider cannot be loaded', function () {
        it('falls back to a no-op provider', function () {
            const result = loadFresh(new Error('not found'));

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

        it('fallback addProbe returns an object with a fire function', function () {
            const result = loadFresh(new Error('not found'));
            const p = result.addProbe('x');
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(p.fire(), undefined);
        });

        it('populates _rstfy_probes with probes that can fire', function () {
            const result = loadFresh(new Error('not found'));
            const names = Object.keys(result._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof result._rstfy_probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    result._rstfy_probes[n].fire(function () {});
                });
            });
        });

        it('falls back when createDTraceProvider throws', function () {
            const dtrace = {
                createDTraceProvider: function () {
                    throw new Error('boom');
                }
            };
            const result = loadFresh(dtrace);
            assert.strictEqual(typeof result.addProbe, 'function');
            assert.strictEqual(typeof result.nextId, 'function');
            assert.ok(result._rstfy_probes);
        });
    });

    describe('nextId', function () {
        it('returns sequential, increasing integers starting at 1', function () {
            const result = loadFresh(new Error('not found'));
            const a = result.nextId();
            const b = result.nextId();
            const c = result.nextId();
            assert.strictEqual(a, 1);
            assert.strictEqual(b, 2);
            assert.strictEqual(c, 3);
        });

        it('keeps state per loaded module instance', function () {
            const r1 = loadFresh(new Error('x'));
            r1.nextId();
            r1.nextId();
            const r2 = loadFresh(new Error('x'));
            assert.strictEqual(r2.nextId(), 1);
        });
    });

    describe('caching', function () {
        it('returns the same provider on subsequent requires', function () {
            const first = loadFresh(new Error('x'));
            const second = require(MODULE_PATH);
            assert.strictEqual(first, second);
        });
    });
});
