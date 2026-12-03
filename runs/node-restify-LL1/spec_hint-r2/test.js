'use strict';

var assert = require('assert');
var sinon = require('sinon');

var PLUGIN_PATH = require.resolve('../lib/plugins/cpuUsageThrottle.js');

describe('cpuUsageThrottle updateReject', function () {
    var clock;
    var pidusageStub;
    var pidusagePath;
    var originalPidusageExports;
    var plugin;
    var opts;
    var createPlugin;

    beforeEach(function () {
        // make sure pidusage is loaded so it is present in the require cache
        require('pidusage');
        pidusagePath = require.resolve('pidusage');
        originalPidusageExports = require.cache[pidusagePath].exports;

        pidusageStub = sinon.stub();
        require.cache[pidusagePath].exports = pidusageStub;

        delete require.cache[PLUGIN_PATH];
        createPlugin = require(PLUGIN_PATH);

        clock = sinon.useFakeTimers(1000000);

        opts = { limit: 0.5, max: 0.8, interval: 100 };
        plugin = createPlugin(opts);
    });

    afterEach(function () {
        if (plugin) {
            if (typeof plugin.close === 'function') {
                plugin.close();
            }
            clearTimeout(plugin._timeout);
        }
        clock.restore();
        require.cache[pidusagePath].exports = originalPidusageExports;
        delete require.cache[PLUGIN_PATH];
    });

    it('calls pidusage with the current pid on creation', function () {
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('inserts cpu / 100 into the ewma and updates _cpu and _reject', function () {
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 70 });

        assert.strictEqual(insertSpy.callCount, 1);
        assert.strictEqual(insertSpy.firstCall.args[0], 0.7);
        assert.strictEqual(plugin._cpu, plugin._ewma.value());
        assert.strictEqual(
            plugin._reject,
            (plugin._cpu - opts.limit) / (opts.max - opts.limit)
        );
    });

    it('produces a negative _reject when cpu is below the limit', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 0 });

        assert.ok(plugin._reject <= 0);
    });

    it('produces a positive _reject when cpu is above the limit', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 100 });

        assert.ok(plugin._cpu > 0);
        assert.strictEqual(
            plugin._reject,
            (plugin._cpu - opts.limit) / (opts.max - opts.limit)
        );
    });

    it('requeues itself after a successful stat', function () {
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 10 });
        assert.ok(plugin._timeout);
        assert.strictEqual(pidusageStub.callCount, 1);

        clock.tick(opts.interval);
        assert.strictEqual(pidusageStub.callCount, 2);
        assert.strictEqual(pidusageStub.secondCall.args[0], process.pid);
    });

    it('requeues itself and makes no decisions when pidusage errors', function () {
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cb = pidusageStub.firstCall.args[1];
        var prevCpu = plugin._cpu;
        var prevReject = plugin._reject;
        var prevDelta = plugin._timeoutDelta;

        cb(new Error('boom'), undefined);

        assert.ok(plugin._timeout);
        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(plugin._cpu, prevCpu);
        assert.strictEqual(plugin._reject, prevReject);
        assert.strictEqual(plugin._timeoutDelta, prevDelta);

        clock.tick(opts.interval);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('ignores stats with a non-number cpu', function () {
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cb = pidusageStub.firstCall.args[1];
        var prevCpu = plugin._cpu;
        var prevReject = plugin._reject;

        cb(null, { cpu: '50' });
        cb(null, {});

        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(plugin._cpu, prevCpu);
        assert.strictEqual(plugin._reject, prevReject);
    });

    it('ignores stats with NaN cpu and still requeues', function () {
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: NaN });

        assert.strictEqual(insertSpy.callCount, 0);
        assert.ok(plugin._timeout);
    });

    it('ignores a missing stat', function () {
        var insertSpy = sinon.spy(plugin._ewma, 'insert');
        var cb = pidusageStub.firstCall.args[1];

        cb(null, null);

        assert.strictEqual(insertSpy.callCount, 0);
        assert.ok(plugin._timeout);
    });

    it('computes _timeoutDelta and resets _timeoutStart', function () {
        var cb = pidusageStub.firstCall.args[1];

        plugin._timeoutStart = Date.now();
        clock.tick(opts.interval + 30);
        var now = Date.now();

        cb(null, { cpu: 20 });

        assert.strictEqual(plugin._timeoutDelta, 30);
        assert.strictEqual(plugin._timeoutStart, now);
    });
});
