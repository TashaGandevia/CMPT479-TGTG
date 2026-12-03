'use strict';

var assert = require('assert');
var sinon = require('sinon');

var PLUGIN_PATH = require.resolve('../lib/plugins/cpuUsageThrottle.js');
var PIDUSAGE_PATH = require.resolve('pidusage');

describe('cpuUsageThrottle updateReject', function () {
    var clock;
    var pidusageCalls;
    var origPidusageCache;
    var origPluginCache;
    var plugin;
    var cpuUsageThrottle;

    var OPTS = { limit: 0.5, max: 0.9, interval: 100, halfLife: 50 };

    function fakePidusage(pid, cb) {
        pidusageCalls.push({ pid: pid, cb: cb });
    }

    function lastCall() {
        return pidusageCalls[pidusageCalls.length - 1];
    }

    function fakeEwma(value) {
        return {
            insert: sinon.stub(),
            value: sinon.stub().returns(value)
        };
    }

    beforeEach(function () {
        clock = sinon.useFakeTimers();
        pidusageCalls = [];

        origPidusageCache = require.cache[PIDUSAGE_PATH];
        origPluginCache = require.cache[PLUGIN_PATH];

        require.cache[PIDUSAGE_PATH] = {
            id: PIDUSAGE_PATH,
            filename: PIDUSAGE_PATH,
            loaded: true,
            exports: fakePidusage
        };
        delete require.cache[PLUGIN_PATH];

        cpuUsageThrottle = require('../lib/plugins/cpuUsageThrottle.js');
        plugin = cpuUsageThrottle(OPTS);
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        clock.restore();

        if (origPidusageCache) {
            require.cache[PIDUSAGE_PATH] = origPidusageCache;
        } else {
            delete require.cache[PIDUSAGE_PATH];
        }

        if (origPluginCache) {
            require.cache[PLUGIN_PATH] = origPluginCache;
        } else {
            delete require.cache[PLUGIN_PATH];
        }
    });

    it('should call pidusage with the current process pid on creation', function () {
        assert.strictEqual(pidusageCalls.length, 1);
        assert.strictEqual(pidusageCalls[0].pid, process.pid);
        assert.strictEqual(typeof pidusageCalls[0].cb, 'function');
    });

    it('should insert cpu/100 into the ewma and update _cpu', function () {
        var ewma = fakeEwma(0.7);
        plugin._ewma = ewma;

        lastCall().cb(null, { cpu: 70 });

        assert.ok(ewma.insert.calledOnce);
        assert.strictEqual(ewma.insert.firstCall.args[0], 0.7);
        assert.strictEqual(plugin._cpu, 0.7);
    });

    it('should compute _reject from cpu, limit and max', function () {
        plugin._ewma = fakeEwma(0.7);

        lastCall().cb(null, { cpu: 70 });

        var expected = (0.7 - OPTS.limit) / (OPTS.max - OPTS.limit);
        assert.ok(Math.abs(plugin._reject - expected) < 1e-9);
    });

    it('should produce a negative _reject when cpu is under the limit', function () {
        plugin._ewma = fakeEwma(0.2);

        lastCall().cb(null, { cpu: 20 });

        assert.ok(plugin._reject < 0);
    });

    it('should produce _reject of 1 when cpu equals max', function () {
        plugin._ewma = fakeEwma(0.9);

        lastCall().cb(null, { cpu: 90 });

        assert.ok(Math.abs(plugin._reject - 1) < 1e-9);
    });

    it('should schedule another pidusage call after the interval', function () {
        plugin._ewma = fakeEwma(0.3);
        assert.strictEqual(pidusageCalls.length, 1);

        lastCall().cb(null, { cpu: 30 });
        assert.strictEqual(pidusageCalls.length, 1);

        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageCalls.length, 2);
        assert.strictEqual(pidusageCalls[1].pid, process.pid);
    });

    it('should requeue even when pidusage returns an error', function () {
        var ewma = fakeEwma(0.3);
        plugin._ewma = ewma;
        var before = plugin._reject;

        lastCall().cb(new Error('boom'), undefined);

        assert.ok(ewma.insert.notCalled);
        assert.strictEqual(plugin._reject, before);

        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('should not update state when stat is missing', function () {
        var ewma = fakeEwma(0.9);
        plugin._ewma = ewma;
        var beforeReject = plugin._reject;
        var beforeCpu = plugin._cpu;

        lastCall().cb(null, undefined);

        assert.ok(ewma.insert.notCalled);
        assert.strictEqual(plugin._reject, beforeReject);
        assert.strictEqual(plugin._cpu, beforeCpu);
    });

    it('should not update state when stat.cpu is not a number', function () {
        var ewma = fakeEwma(0.9);
        plugin._ewma = ewma;
        var beforeReject = plugin._reject;

        lastCall().cb(null, { cpu: '50' });

        assert.ok(ewma.insert.notCalled);
        assert.strictEqual(plugin._reject, beforeReject);
        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('should not update state when stat.cpu is NaN', function () {
        var ewma = fakeEwma(0.9);
        plugin._ewma = ewma;
        var beforeReject = plugin._reject;

        lastCall().cb(null, { cpu: NaN });

        assert.ok(ewma.insert.notCalled);
        assert.strictEqual(plugin._reject, beforeReject);
        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('should compute _timeoutDelta as elapsed time minus interval', function () {
        plugin._ewma = fakeEwma(0.6);

        clock.tick(OPTS.interval + 30);
        lastCall().cb(null, { cpu: 60 });

        assert.strictEqual(plugin._timeoutDelta, 30);
    });

    it('should reset the timeout start so subsequent deltas are relative', function () {
        plugin._ewma = fakeEwma(0.6);

        clock.tick(OPTS.interval + 30);
        lastCall().cb(null, { cpu: 60 });
        assert.strictEqual(plugin._timeoutDelta, 30);

        // Next scheduled pidusage call fires exactly one interval later
        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageCalls.length, 2);
        lastCall().cb(null, { cpu: 60 });

        assert.strictEqual(plugin._timeoutDelta, 0);
    });

    it('should not change _timeoutDelta when stat is invalid', function () {
        plugin._ewma = fakeEwma(0.6);
        var before = plugin._timeoutDelta;

        clock.tick(OPTS.interval + 50);
        lastCall().cb(null, { cpu: NaN });

        assert.strictEqual(plugin._timeoutDelta, before);
    });

    it('should stop rescheduling after close()', function () {
        plugin._ewma = fakeEwma(0.6);
        lastCall().cb(null, { cpu: 60 });

        plugin.close();
        clock.tick(OPTS.interval * 5);

        assert.strictEqual(pidusageCalls.length, 1);
    });
});
