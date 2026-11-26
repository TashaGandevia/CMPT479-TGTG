'use strict';

var assert = require('assert');
var path = require('path');
var sinon = require('sinon');

var PLUGIN_PATH = path.resolve(
    __dirname,
    '../lib/plugins/cpuUsageThrottle.js'
);

describe('cpuUsageThrottle updateReject', function () {
    var clock;
    var pidusageStub;
    var pidusagePath;
    var originalPidusageCache;
    var hadPidusageCache;
    var plugin;
    var fakeEwma;
    var cpuUsageThrottle;

    var INTERVAL = 500;
    var LIMIT = 0.5;
    var MAX = 1;

    function loadPlugin() {
        delete require.cache[PLUGIN_PATH];
        return require(PLUGIN_PATH);
    }

    // Invoke the callback of the most recent pidusage call
    function respond(err, stat) {
        var call = pidusageStub.lastCall;
        assert.ok(call, 'pidusage should have been called');
        call.args[1](err, stat);
    }

    beforeEach(function () {
        clock = sinon.useFakeTimers(1000);

        pidusageStub = sinon.stub();
        pidusagePath = require.resolve('pidusage');
        hadPidusageCache = Object.prototype.hasOwnProperty.call(
            require.cache,
            pidusagePath
        );
        originalPidusageCache = require.cache[pidusagePath];
        require.cache[pidusagePath] = {
            id: pidusagePath,
            filename: pidusagePath,
            loaded: true,
            exports: pidusageStub
        };

        cpuUsageThrottle = loadPlugin();
        plugin = cpuUsageThrottle({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL
        });

        // Replace ewma with a deterministic fake
        fakeEwma = {
            inserted: [],
            next: 0,
            insert: function (v) {
                this.inserted.push(v);
            },
            value: function () {
                return this.next;
            }
        };
        plugin._ewma = fakeEwma;
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        clock.restore();
        if (hadPidusageCache) {
            require.cache[pidusagePath] = originalPidusageCache;
        } else {
            delete require.cache[pidusagePath];
        }
        delete require.cache[PLUGIN_PATH];
    });

    it('calls pidusage with the current process pid on creation', function () {
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('inserts cpu / 100 into the ewma and stores the value as _cpu', function () {
        fakeEwma.next = 0.8;
        respond(null, { cpu: 80 });
        assert.deepStrictEqual(fakeEwma.inserted, [0.8]);
        assert.strictEqual(plugin._cpu, 0.8);
    });

    it('computes _reject as (cpu - limit) / (max - limit)', function () {
        fakeEwma.next = 0.75;
        respond(null, { cpu: 75 });
        assert.ok(Math.abs(plugin._reject - 0.5) < 1e-9);
    });

    it('produces a negative _reject when cpu is below the limit', function () {
        fakeEwma.next = 0.25;
        respond(null, { cpu: 25 });
        assert.ok(plugin._reject < 0);
        assert.ok(Math.abs(plugin._reject - -0.5) < 1e-9);
    });

    it('produces _reject of 1 when cpu equals max', function () {
        fakeEwma.next = MAX;
        respond(null, { cpu: 100 });
        assert.ok(Math.abs(plugin._reject - 1) < 1e-9);
    });

    it('reschedules itself after a successful reading', function () {
        fakeEwma.next = 0.6;
        respond(null, { cpu: 60 });
        assert.strictEqual(pidusageStub.callCount, 1);
        clock.tick(INTERVAL - 1);
        assert.strictEqual(pidusageStub.callCount, 1);
        clock.tick(1);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('stores a new timeout handle in _timeout', function () {
        var before = plugin._timeout;
        respond(null, { cpu: 10 });
        assert.ok(plugin._timeout);
        assert.notStrictEqual(plugin._timeout, before);
    });

    it('updates _timeoutDelta and _timeoutStart', function () {
        var start = plugin._timeoutStart;
        clock.tick(INTERVAL + 200);
        // the timer fired -> pidusage called again; use latest callback
        fakeEwma.next = 0.6;
        var now = Date.now();
        respond(null, { cpu: 60 });
        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('has near-zero _timeoutDelta when the callback is on time', function () {
        var start = plugin._timeoutStart;
        clock.tick(INTERVAL);
        var now = Date.now();
        respond(null, { cpu: 20 });
        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutDelta, 0);
    });

    describe('when cpu usage cannot be determined', function () {
        function assertNoDecision(err, stat) {
            plugin._cpu = 0.3;
            plugin._reject = 0.123;
            plugin._timeoutDelta = 7;
            var start = plugin._timeoutStart;
            var callsBefore = pidusageStub.callCount;

            respond(err, stat);

            assert.deepStrictEqual(fakeEwma.inserted, []);
            assert.strictEqual(plugin._cpu, 0.3);
            assert.strictEqual(plugin._reject, 0.123);
            assert.strictEqual(plugin._timeoutDelta, 7);
            assert.strictEqual(plugin._timeoutStart, start);

            // still requeued
            clock.tick(INTERVAL);
            assert.strictEqual(pidusageStub.callCount, callsBefore + 1);
        }

        it('ignores an error with no stat', function () {
            assertNoDecision(new Error('boom'), undefined);
        });

        it('ignores a null stat', function () {
            assertNoDecision(null, null);
        });

        it('ignores a stat without cpu', function () {
            assertNoDecision(null, {});
        });

        it('ignores a non-number cpu', function () {
            assertNoDecision(null, { cpu: '50' });
        });

        it('ignores a NaN cpu', function () {
            assertNoDecision(null, { cpu: NaN });
        });
    });

    it('keeps polling repeatedly across intervals', function () {
        fakeEwma.next = 0.5;
        respond(null, { cpu: 50 });
        clock.tick(INTERVAL);
        respond(null, { cpu: 50 });
        clock.tick(INTERVAL);
        respond(null, { cpu: 50 });
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, 4);
        assert.strictEqual(fakeEwma.inserted.length, 3);
    });

    it('stops polling after close()', function () {
        respond(null, { cpu: 50 });
        plugin.close();
        clock.tick(INTERVAL * 5);
        assert.strictEqual(pidusageStub.callCount, 1);
    });
});
