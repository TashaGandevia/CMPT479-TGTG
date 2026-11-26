'use strict';

var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var pidusagePath;
    var originalPidusageExports;
    var pidusageStub;
    var clock;
    var plugin;
    var cpuUsageThrottle;

    var LIMIT = 0.5;
    var MAX = 1;
    var INTERVAL = 500;

    beforeEach(function () {
        // make sure pidusage is in the require cache, then swap its exports
        require('pidusage');
        pidusagePath = require.resolve('pidusage');
        originalPidusageExports = require.cache[pidusagePath].exports;
        pidusageStub = sinon.stub();
        require.cache[pidusagePath].exports = pidusageStub;

        // reload the plugin so it picks up the stubbed pidusage
        delete require.cache[pluginPath];

        clock = sinon.useFakeTimers();

        cpuUsageThrottle = require('../lib/plugins/cpuUsageThrottle.js');
        plugin = cpuUsageThrottle({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL
        });
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        clock.restore();
        require.cache[pidusagePath].exports = originalPidusageExports;
        delete require.cache[pluginPath];
    });

    it('calls pidusage with the current process pid on creation', function () {
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('requeues itself even when pidusage returns an error', function () {
        var cb = pidusageStub.firstCall.args[1];
        cb(new Error('boom'), undefined);
        assert.strictEqual(pidusageStub.callCount, 1);
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('does not change state when stat is missing', function () {
        var cb = pidusageStub.firstCall.args[1];
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var deltaBefore = plugin._timeoutDelta;

        cb(null, undefined);

        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);
    });

    it('does not change state when stat.cpu is not a number', function () {
        var cb = pidusageStub.firstCall.args[1];
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        cb(null, { cpu: '50' });

        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
    });

    it('does not change state when stat.cpu is NaN', function () {
        var cb = pidusageStub.firstCall.args[1];
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        cb(null, { cpu: NaN });

        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
    });

    it('still requeues when stat is invalid', function () {
        var cb = pidusageStub.firstCall.args[1];
        cb(null, { cpu: NaN });
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('inserts cpu / 100 into the ewma and updates _cpu', function () {
        var cb = pidusageStub.firstCall.args[1];
        var insertSpy = sinon.spy(plugin._ewma, 'insert');

        cb(null, { cpu: 80 });

        assert.strictEqual(insertSpy.callCount, 1);
        assert.strictEqual(insertSpy.firstCall.args[0], 0.8);
        assert.strictEqual(plugin._cpu, plugin._ewma.value());
    });

    it('computes _reject from cpu, limit and max', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 90 });

        var expected = (plugin._cpu - LIMIT) / (MAX - LIMIT);
        assert.strictEqual(plugin._reject, expected);
        assert.ok(plugin._reject > 0);
    });

    it('produces a negative _reject when cpu is below the limit', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 0 });

        assert.ok(plugin._reject < 0);
        assert.strictEqual(
            plugin._reject,
            (plugin._cpu - LIMIT) / (MAX - LIMIT)
        );
    });

    it('accepts a cpu value of 0 as valid', function () {
        var cb = pidusageStub.firstCall.args[1];
        var insertSpy = sinon.spy(plugin._ewma, 'insert');

        cb(null, { cpu: 0 });

        assert.strictEqual(insertSpy.callCount, 1);
        assert.strictEqual(insertSpy.firstCall.args[0], 0);
    });

    it('computes _timeoutDelta and resets _timeoutStart', function () {
        var cb = pidusageStub.firstCall.args[1];
        var start = plugin._timeoutStart;

        clock.tick(INTERVAL + 150);
        cb(null, { cpu: 10 });

        assert.strictEqual(plugin._timeoutDelta, 150);
        assert.strictEqual(plugin._timeoutStart, start + INTERVAL + 150);
    });

    it('has zero _timeoutDelta when called exactly on schedule', function () {
        var cb = pidusageStub.firstCall.args[1];

        clock.tick(INTERVAL);
        cb(null, { cpu: 10 });

        assert.strictEqual(plugin._timeoutDelta, 0);
    });

    it('schedules the next update after a successful stat', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 40 });
        assert.strictEqual(pidusageStub.callCount, 1);

        clock.tick(INTERVAL - 1);
        assert.strictEqual(pidusageStub.callCount, 1);

        clock.tick(1);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('stores the timer handle in _timeout', function () {
        var cb = pidusageStub.firstCall.args[1];
        cb(null, { cpu: 40 });
        assert.ok(plugin._timeout);
    });
});
