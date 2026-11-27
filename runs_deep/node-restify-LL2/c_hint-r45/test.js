'use strict';

var assert = require('assert');
var Module = require('module');
var sinon = require('sinon');

var DTRACE_PATH = require.resolve('../lib/dtrace.js');

describe('exportStaticProvider (lib/dtrace.js)', function () {
    var origLoad = Module._load;
    var loadStub;

    function stubDtraceProvider(impl) {
        loadStub = sinon.stub(Module, '_load').callsFake(function (request) {
            if (request === 'dtrace-provider') {
                return impl();
            }
            return origLoad.apply(this, arguments);
        });
    }

    function loadFresh() {
        delete require.cache[DTRACE_PATH];
        return require('../lib/dtrace.js');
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

        it('returns a no-op provider', function () {
            var p = loadFresh();
            assert.strictEqual(typeof p.fire, 'function');
            assert.strictEqual(typeof p.enable, 'function');
            assert.strictEqual(typeof p.addProbe, 'function');
            assert.strictEqual(typeof p.removeProbe, 'function');
            assert.strictEqual(typeof p.disable, 'function');
            assert.strictEqual(p.fire(), undefined);
            assert.strictEqual(p.removeProbe(), undefined);
            assert.strictEqual(p.disable(), undefined);
        });

        it('addProbe returns an object with a no-op fire', function () {
            var p = loadFresh();
            var probe = p.addProbe('x');
            assert.strictEqual(typeof probe.fire, 'function');
            assert.strictEqual(probe.fire(), undefined);
        });

        it('registers probes in _rstfy_probes', function () {
            var p = loadFresh();
            assert.strictEqual(typeof p._rstfy_probes, 'object');
            var keys = Object.keys(p._rstfy_probes);
            assert.ok(keys.length > 0);
            keys.forEach(function (k) {
                assert.strictEqual(typeof p._rstfy_probes[k].fire,
                    'function');
            });
        });

        it('nextId returns incrementing ids starting at 1', function () {
            var p = loadFresh();
            assert.strictEqual(typeof p.nextId, 'function');
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
            assert.strictEqual(p.nextId(), 3);
        });

        it('returns the same provider on repeated require', function () {
            var p = loadFresh();
            assert.strictEqual(require('../lib/dtrace.js'), p);
        });
    });

    describe('when dtrace-provider is available', function () {
        var fakeProvider;
        var createStub;

        beforeEach(function () {
            var counter = 0;
            fakeProvider = {
                addProbe: sinon.spy(function () {
                    return { id: ++counter, fire: function () {} };
                }),
                enable: sinon.spy()
            };
            createStub = sinon.stub().returns(fakeProvider);
            stubDtraceProvider(function () {
                return { createDTraceProvider: createStub };
            });
        });

        it('creates a provider named restify', function () {
            var p = loadFresh();
            assert.ok(createStub.calledOnce);
            assert.ok(createStub.calledWith('restify'));
            assert.strictEqual(p, fakeProvider);
        });

        it('adds each probe with its name as first argument', function () {
            var p = loadFresh();
            assert.ok(fakeProvider.addProbe.callCount > 0);
            var names = fakeProvider.addProbe.args.map(function (a) {
                assert.strictEqual(typeof a[0], 'string');
                return a[0];
            });
            assert.deepStrictEqual(Object.keys(p._rstfy_probes), names);
        });

        it('stores the probes returned by addProbe', function () {
            var p = loadFresh();
            var names = Object.keys(p._rstfy_probes);
            names.forEach(function (name, i) {
                assert.strictEqual(p._rstfy_probes[name].id, i + 1);
            });
        });

        it('enables the provider once, after adding probes', function () {
            loadFresh();
            assert.ok(fakeProvider.enable.calledOnce);
            assert.ok(fakeProvider.enable.calledAfter(
                fakeProvider.addProbe.lastCall ?
                    fakeProvider.addProbe : fakeProvider.enable));
        });

        it('attaches nextId to the provider', function () {
            var p = loadFresh();
            assert.strictEqual(p.nextId(), 1);
            assert.strictEqual(p.nextId(), 2);
        });

        it('does not create the provider again on repeated require',
            function () {
                var p = loadFresh();
                var again = require('../lib/dtrace.js');
                assert.strictEqual(again, p);
                assert.ok(createStub.calledOnce);
            });
    });
});
