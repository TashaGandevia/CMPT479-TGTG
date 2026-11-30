const assert = require('assert');
const Module = require('module');
const sinon = require('sinon');

const DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('lib/dtrace.js exportStaticProvider', function () {
    let loadStub;
    let originalLoad;

    function freshRequire() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
    }

    function stubDtraceProvider(behaviour) {
        originalLoad = Module._load;
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return behaviour();
            }
            return originalLoad.apply(this, arguments);
        });
    }

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        delete require.cache[DTRACE_PATH];
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a fallback no-op provider', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider.fire, 'function');
            assert.strictEqual(typeof provider.enable, 'function');
            assert.strictEqual(typeof provider.addProbe, 'function');
            assert.strictEqual(typeof provider.removeProbe, 'function');
            assert.strictEqual(typeof provider.disable, 'function');
            assert.strictEqual(provider.fire(), undefined);
            assert.strictEqual(provider.enable(), undefined);
        });

        it('fallback addProbe returns an object with a fire function', function () {
            const provider = freshRequire();
            const probe = provider.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers all probes in _rstfy_probes', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider._rstfy_probes, 'object');
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            names.forEach(function (name) {
                const probe = provider._rstfy_probes[name];
                assert.strictEqual(typeof probe.fire, 'function');
            });
        });

        it('nextId starts at 1 and increments', function () {
            const provider = freshRequire();
            assert.strictEqual(typeof provider.nextId, 'function');
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require (cached)', function () {
            const a = freshRequire();
            const b = require('../lib/dtrace.js');
            assert.strictEqual(a, b);
        });

        it('a fresh load resets the id counter', function () {
            const a = freshRequire();
            a.nextId();
            a.nextId();
            const b = freshRequire();
            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        let fakeProvider;
        let createStub;
        let probes;

        beforeEach(function () {
            probes = [];
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    const p = { fire: sinon.spy() };
                    probes.push(p);
                    return p;
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify and returns it', function () {
            const provider = freshRequire();
            assert.ok(createStub.calledOnce);
            assert.strictEqual(createStub.firstCall.args[0], 'restify');
            assert.strictEqual(provider, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            const provider = freshRequire();
            const names = Object.keys(provider._rstfy_probes);
            assert.ok(names.length > 0);
            assert.strictEqual(fakeProvider.addProbe.callCount, names.length);
            fakeProvider.addProbe.getCalls().forEach(function (call, i) {
                assert.strictEqual(typeof call.args[0], 'string');
                assert.strictEqual(call.args[0], names[i]);
                assert.strictEqual(call.thisValue, fakeProvider);
            });
        });

        it('stores the probes returned by addProbe', function () {
            const provider = freshRequire();
            const names = Object.keys(provider._rstfy_probes);
            names.forEach(function (name, i) {
                assert.strictEqual(provider._rstfy_probes[name], probes[i]);
            });
        });

        it('enables the provider exactly once, after adding probes', function () {
            freshRequire();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(
                fakeProvider.enable.calledAfter(
                    fakeProvider.addProbe.lastCall
                )
            );
        });

        it('attaches nextId to the provider', function () {
            const provider = freshRequire();
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });

        it('does not re-create the provider on subsequent requires', function () {
            freshRequire();
            require('../lib/dtrace.js');
            assert.ok(createStub.calledOnce);
            assert.ok(fakeProvider.enable.calledOnce);
        });
    });
});
