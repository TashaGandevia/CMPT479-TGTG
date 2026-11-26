'use strict';

var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var pidusagePath = require.resolve('pidusage');

    var originalPidusageCache;
    var originalPluginCache;
    var cpuUsageThrottle;
    var pidusageCalls;
    var clock;
    var plugin;

    var INTERVAL = 100;
    var LIMIT = 0.5;
    var MAX = 1;

    function fakePidusage(pid, cb) {
        pidusageCalls.push({ pid: pid, cb: cb });
    }

    before(function () {
        originalPidusageCache = require.cache[pidusagePath];
        originalPluginCache = require.cache[pluginPath];

        require.cache[pidusagePath] = {
            id: pidusagePath,
            filename: pidusagePath,
            loaded: true,
            exports: fakePidusage
        };
        delete require.cache[pluginPath];
        cpuUsageThrottle = require(pluginPath);
    });

    after(function () {
        if (originalPidusageCache) {
            require.cache[pidusagePath] = originalPidusageCache;
        } else {
            delete require.cache[pidusagePath];
        }
        if (originalPluginCache) {
            require.cache[pluginPath] = originalPluginCache;
        } else {
            delete require.cache[pluginPath];
        }
    });

    beforeEach(function () {
        pidusageCalls = [];
        clock = sinon.useFakeTimers();
        plugin = cpuUsageThrottle({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL,
            halfLife: 250
        });
    });

    afterEach(function () {
        plugin.close();
        clock.restore();
    });

    // Fire the first scheduled updateReject
    function triggerUpdate() {
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 1);
        return pidusageCalls[pidusageCalls.length - 1];
    }

    it('calls pidusage with the current process pid', function () {
        var call = triggerUpdate();
        assert.strictEqual(call.pid, process.pid);
        assert.strictEqual(typeof call.cb, 'function');
    });

    it('requeues itself after a successful stat', function () {
        var call = triggerUpdate();
        call.cb(null, { cpu: 80 });
        assert.strictEqual(pidusageCalls.length, 1);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('requeues itself when pidusage errors and does not update state', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var startBefore = plugin._timeoutStart;
        var deltaBefore = plugin._timeoutDelta;

        call.cb(new Error('boom'), undefined);

        assert.strictEqual(insertSpy.called, false);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(plugin._timeoutStart, startBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);

        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('does not update state when stat is missing', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        call.cb(null, undefined);
        assert.strictEqual(insertSpy.called, false);
        assert.strictEqual(plugin._cpu, 0);
        assert.strictEqual(plugin._reject, 0);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('does not update state when stat.cpu is not a number', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        call.cb(null, { cpu: '50' });
        assert.strictEqual(insertSpy.called, false);
        assert.strictEqual(plugin._cpu, 0);
        assert.strictEqual(plugin._reject, 0);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('does not update state when stat.cpu is NaN', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        call.cb(null, { cpu: NaN });
        assert.strictEqual(insertSpy.called, false);
        assert.strictEqual(plugin._cpu, 0);
        assert.strictEqual(plugin._reject, 0);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('does not update state when stat has no cpu property', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        call.cb(null, {});
        assert.strictEqual(insertSpy.called, false);
        assert.strictEqual(plugin._cpu, 0);
    });

    it('inserts cpu / 100 into the ewma and stores its value', function () {
        var call = triggerUpdate();
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        call.cb(null, { cpu: 80 });
        assert.strictEqual(insertSpy.callCount, 1);
        assert.strictEqual(insertSpy.firstCall.args[0], 0.8);
        assert.strictEqual(plugin._cpu, plugin._ewma.value());
        assert.strictEqual(typeof plugin._cpu, 'number');
        assert.ok(!Number.isNaN(plugin._cpu));
        assert.ok(plugin._cpu > 0);
    });

    it('computes reject from cpu, limit and max', function () {
        var call = triggerUpdate();
        call.cb(null, { cpu: 80 });
        var expected = (plugin._cpu - LIMIT) / (MAX - LIMIT);
        assert.strictEqual(plugin._reject, expected);
    });

    it('produces a negative reject when cpu is below the limit', function () {
        var call = triggerUpdate();
        call.cb(null, { cpu: 1 });
        assert.ok(plugin._cpu < LIMIT);
        assert.ok(plugin._reject < 0);
    });

    it('produces a positive reject when cpu is above the limit', function () {
        var call = triggerUpdate();
        call.cb(null, { cpu: 100 });
        assert.ok(plugin._cpu > LIMIT);
        assert.ok(plugin._reject > 0);
    });

    it('computes timeoutDelta and resets timeoutStart', function () {
        var call = triggerUpdate();
        var startBefore = plugin._timeoutStart;

        // pidusage takes an extra 30ms to respond
        clock.tick(30);
        var now = Date.now();
        call.cb(null, { cpu: 60 });

        assert.strictEqual(plugin._timeoutDelta, now - startBefore - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('replaces plugin._timeout with a new timer on each run', function () {
        var call = triggerUpdate();
        var timeoutBefore = plugin._timeout;
        call.cb(null, { cpu: 60 });
        assert.notStrictEqual(plugin._timeout, timeoutBefore);
    });

    it('stops requeueing after close()', function () {
        var call = triggerUpdate();
        call.cb(null, { cpu: 60 });
        plugin.close();
        clock.tick(INTERVAL * 5);
        assert.strictEqual(pidusageCalls.length, 1);
    });
});
