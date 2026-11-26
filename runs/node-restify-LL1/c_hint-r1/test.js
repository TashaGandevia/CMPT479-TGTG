'use strict';

var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var pidusagePath = require.resolve('pidusage');
    var originalPidusageEntry;
    var pidusageStub;
    var clock;
    var plugin;
    var INTERVAL = 100;

    function createPlugin() {
        var cpuUsageThrottle = require(pluginPath);
        plugin = cpuUsageThrottle({
            limit: 0.5,
            max: 1.0,
            interval: INTERVAL
        });
        // Make sure a pidusage call is pending (updateReject has run once)
        if (pidusageStub.callCount === 0) {
            clock.tick(INTERVAL);
        }
        return plugin;
    }

    function lastCallback() {
        var call = pidusageStub.lastCall;
        assert.ok(call, 'pidusage should have been called');
        return call.args[call.args.length - 1];
    }

    beforeEach(function () {
        clock = sinon.useFakeTimers();
        pidusageStub = sinon.stub();
        originalPidusageEntry = require.cache[pidusagePath];
        require.cache[pidusagePath] = {
            id: pidusagePath,
            filename: pidusagePath,
            loaded: true,
            exports: pidusageStub
        };
        delete require.cache[pluginPath];
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        plugin = null;
        clock.restore();
        delete require.cache[pluginPath];
        if (originalPidusageEntry) {
            require.cache[pidusagePath] = originalPidusageEntry;
        } else {
            delete require.cache[pidusagePath];
        }
    });

    it('should query pidusage with the current process pid', function () {
        createPlugin();
        assert.ok(pidusageStub.called);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof lastCallback(), 'function');
    });

    it('should update _cpu and _reject from a valid stat', function () {
        createPlugin();
        lastCallback()(null, { cpu: 75 });
        assert.strictEqual(plugin._cpu, 0.75);
        // (0.75 - 0.5) / (1.0 - 0.5)
        assert.strictEqual(plugin._reject, 0.5);
    });

    it('should produce a negative _reject when under the limit', function () {
        createPlugin();
        lastCallback()(null, { cpu: 25 });
        assert.strictEqual(plugin._cpu, 0.25);
        assert.ok(plugin._reject < 0);
        assert.strictEqual(plugin._reject, -0.5);
    });

    it('should requeue itself after a successful stat', function () {
        createPlugin();
        var before = pidusageStub.callCount;
        lastCallback()(null, { cpu: 60 });
        assert.strictEqual(pidusageStub.callCount, before);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, before + 1);
    });

    it('should requeue itself and not change state on error', function () {
        createPlugin();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var before = pidusageStub.callCount;
        lastCallback()(new Error('boom'), undefined);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, before + 1);
    });

    it('should ignore stat objects without a numeric cpu', function () {
        createPlugin();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var before = pidusageStub.callCount;
        lastCallback()(null, { cpu: 'abc' });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, before + 1);
    });

    it('should ignore NaN cpu values', function () {
        createPlugin();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        lastCallback()(null, { cpu: NaN });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
    });

    it('should ignore a missing stat', function () {
        createPlugin();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        lastCallback()(null, null);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
    });

    it('should not update timeoutStart when stat is invalid', function () {
        createPlugin();
        var startBefore = plugin._timeoutStart;
        var cb = lastCallback();
        clock.tick(INTERVAL + 30);
        cb(null, { cpu: NaN });
        assert.strictEqual(plugin._timeoutStart, startBefore);
    });

    it('should compute _timeoutDelta and reset _timeoutStart', function () {
        createPlugin();
        var start = plugin._timeoutStart;
        var cb = lastCallback();
        clock.tick(INTERVAL + 30);
        var now = Date.now();
        cb(null, { cpu: 50 });
        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, now);
    });
});
