'use strict';

var assert = require('assert');
var fs = require('fs');
var Module = require('module');
var path = require('path');
var sinon = require('sinon');

var DTRACE_PATH = path.resolve(__dirname, '../lib/dtrace.js');

describe('lib/dtrace exportStaticProvider', function () {
    var origLoad = Module._load;
    var loadStub;

    function clearCache() {
        delete require.cache[DTRACE_PATH];
    }

    // Make require('dtrace-provider') inside dtrace.js behave as we want
    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function makeFakeProvider() {
        var provider = {
            addProbe: sinon.spy(function () {
                return { fire: sinon.spy(), fake: true };
            }),
            enable: sinon.spy(),
            disable: sinon.spy(),
            removeProbe: sinon.spy(),
            fire: sinon.spy()
        };
        return provider;
    }

    beforeEach(function () {
        clearCache();
    });

    afterEach(function () {
        if (loadStub) {
            loadStub.restore();
            loadStub = null;
        }
        clearCache();
    });

    describe('when dtrace-provider is unavailable', function () {
        beforeEach(function () {
            stubDtraceProvider(function () {
                throw new Error('Cannot find module dtrace-provider');
            });
        });

        it('exports a stub provider with the expected methods', function () {
            var provider = require(DTRACE_PATH);

            ['fire', 'enable', 'addProbe', 'removeProbe', 'disable',
                'nextId'].forEach(function (m) {
                assert.strictEqual(typeof provider[m], 'function', m);
            });
        });

        it('stub addProbe returns an object with fire', function () {
            var provider = require(DTRACE_PATH);
            var probe = provider.addProbe('x');

            assert.strictEqual(typeof probe.fire, 'function');
            assert.doesNotThrow(function () {
                probe.fire();
            });
        });

        it('registers all probes in _rstfy_probes', function () {
            var provider = require(DTRACE_PATH);
            var names = Object.keys(provider._rstfy_probes);

            assert.ok(names.length > 0);
            names.forEach(function (n) {
                assert.strictEqual(typeof provider._rstfy_probes[n].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var provider = require(DTRACE_PATH);

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            assert.strictEqual(provider.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var a = require(DTRACE_PATH);
            var b = require(DTRACE_PATH);

            assert.strictEqual(a, b);
        });

        it('creates a fresh provider after cache is cleared', function () {
            var a = require(DTRACE_PATH);
            a.nextId();
            clearCache();
            var b = require(DTRACE_PATH);

            assert.notStrictEqual(a, b);
            assert.strictEqual(b.nextId(), 1);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createSpy;

        beforeEach(function () {
            fakeProvider = makeFakeProvider();
            createSpy = sinon.spy(function () {
                return fakeProvider;
            });
            stubDtraceProvider(function () {
                return { createDTraceProvider: createSpy };
            });
        });

        it('creates a provider named restify', function () {
            var provider = require(DTRACE_PATH);

            assert.strictEqual(provider, fakeProvider);
            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(createSpy.firstCall.args[0], 'restify');
        });

        it('adds each probe with its name as first argument', function () {
            var provider = require(DTRACE_PATH);
            var calls = provider.addProbe.getCalls();

            assert.ok(calls.length > 0);
            calls.forEach(function (c) {
                assert.strictEqual(typeof c.args[0], 'string');
                assert.strictEqual(c.thisValue, fakeProvider);
            });
        });

        it('stores returned probes by name in _rstfy_probes', function () {
            var provider = require(DTRACE_PATH);
            var calls = provider.addProbe.getCalls();

            assert.strictEqual(Object.keys(provider._rstfy_probes).length,
                calls.length);
            calls.forEach(function (c) {
                assert.strictEqual(provider._rstfy_probes[c.args[0]],
                    c.returnValue);
            });
        });

        it('enables the provider exactly once, after adding probes',
            function () {
            var provider = require(DTRACE_PATH);

            assert.strictEqual(provider.enable.callCount, 1);
            assert.ok(provider.enable.calledAfter(
                provider.addProbe.lastCall));
        });

        it('does not re-initialize on repeated require', function () {
            require(DTRACE_PATH);
            require(DTRACE_PATH);

            assert.strictEqual(createSpy.callCount, 1);
            assert.strictEqual(fakeProvider.enable.callCount, 1);
        });

        it('attaches nextId to the provider', function () {
            var provider = require(DTRACE_PATH);

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });

    describe('nextId wraparound', function () {
        it('resets to 1 when ID reaches MAX_INT', function () {
            var src = fs.readFileSync(DTRACE_PATH, 'utf8');
            var re = /(MAX_INT\s*=\s*)[^;]+;/;

            if (!re.test(src)) {
                return this.skip();
            }

            stubDtraceProvider(function () {
                throw new Error('no dtrace');
            });

            var patched = src.replace(re, '$13;');
            var m = new Module(DTRACE_PATH, module);
            m.filename = DTRACE_PATH;
            m.paths = Module._nodeModulePaths(path.dirname(DTRACE_PATH));
            m._compile(patched, DTRACE_PATH);
            var provider = m.exports;

            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
            // third increment hits MAX_INT (3) -> reset to 1
            assert.strictEqual(provider.nextId(), 1);
            assert.strictEqual(provider.nextId(), 2);
        });
    });
});
