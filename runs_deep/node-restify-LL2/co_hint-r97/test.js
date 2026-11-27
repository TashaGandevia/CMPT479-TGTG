const assert = require('assert');
const path = require('path');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

function freshRequire(dtraceProviderBehaviour) {
    delete require.cache[DTRACE_PATH];
    const origLoad = Module._load;
    const stub = sinon.stub(Module, '_load').callsFake(function (request) {
        if (request === 'dtrace-provider') {
            return dtraceProviderBehaviour();
        }
        return origLoad.apply(this, arguments);
    });
    try {
        return require(DTRACE_PATH);
    } finally {
        stub.restore();
    }
}

describe('exportStaticProvider (lib/dtrace.js)', function () {
    afterEach(function () {
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        let provider;

        beforeEach(function () {
            provider = freshRequire(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
        });

        it('registers probes with fire functions', function () {
            const probes = provider._rstfy_probes;
            assert.ok(probes && typeof probes === 'object');
            const names = Object.keys(probes);
            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof probes[n].fire, 'function');
                assert.doesNotThrow(function () {
                    probes[n].fire();
                });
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

        it('returns the same provider on repeated require', function () {
            assert.strictEqual(require(DTRACE_PATH), provider);
        });
    });

    describe('when dtrace-provider is available', function () {
        it('creates a "restify" provider, adds probes and enables it', function () {
            const fakeProvider = {
                addProbe: sinon.spy(function (name) {
                    return { name: name, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            const createDTraceProvider = sinon.stub().returns(fakeProvider);

            const provider = freshRequire(function () {
                return { createDTraceProvider: createDTraceProvider };
            });

            assert.strictEqual(provider, fakeProvider);
            assert.ok(createDTraceProvider.calledOnce);
            assert.strictEqual(createDTraceProvider.firstCall.args[0], 'restify');

            assert.ok(fakeProvider.addProbe.callCount > 0);
            assert.ok(fakeProvider.enable.calledOnce);

            // every probe was added with its name as first argument
            fakeProvider.addProbe.args.forEach(function (args) {
                assert.strictEqual(typeof args[0], 'string');
                assert.ok(args.length >= 1);
            });

            const names = Object.keys(provider._rstfy_probes);
            assert.strictEqual(names.length, fakeProvider.addProbe.callCount);
            names.forEach(function (n) {
                assert.strictEqual(provider._rstfy_probes[n].name, n);
            });

            // enable called after probes were added
            assert.ok(
                fakeProvider.enable.calledAfter(fakeProvider.addProbe.lastCall
                    ? fakeProvider.addProbe
                    : fakeProvider.addProbe)
            );
        });

        it('adds nextId to the provider', function () {
            const fakeProvider = {
                addProbe: function () {
                    return { fire: function () {} };
                },
                enable: function () {}
            };
            const provider = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        return fakeProvider;
                    }
                };
            });
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('falls back when createDTraceProvider throws', function () {
            const provider = freshRequire(function () {
                return {
                    createDTraceProvider: function () {
                        throw new Error('boom');
                    }
                };
            });
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.ok(Object.keys(provider._rstfy_probes).length > 0);
        });
    });
});
