var assert = require('assert');
var path = require('path');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pidusagePath = require.resolve('pidusage');
    var pluginPath = path.resolve(
        __dirname,
        '..',
        'lib',
        'plugins',
        'cpuUsageThrottle.js'
    );
    var originalPidusageExports;
    var pidusageStub;
    var clock;
    var plugin;
    var cpuUsageThrottle;

    var INTERVAL = 100;

    function create(opts) {
        plugin = cpuUsageThrottle(
            Object.assign(
                { limit: 0.5, max: 1, interval: INTERVAL, halfLife: 250 },
                opts || {}
            )
        );
        return plugin;
    }

    // Fire the interval timer, which invokes updateReject -> pidusage
    function fireUpdate() {
        clock.tick(INTERVAL);
    }

    function lastCallback() {
        return pidusageStub.lastCall.args[1];
    }

    beforeEach(function () {
        // make sure it is loaded in cache then replace its exports
        require('pidusage');
        originalPidusageExports = require.cache[pidusagePath].exports;
        pidusageStub = sinon.stub();
        require.cache[pidusagePath].exports = pidusageStub;

        delete require.cache[pluginPath];
        cpuUsageThrottle = require(pluginPath);

        clock = sinon.useFakeTimers();
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        plugin = null;
        clock.restore();
        require.cache[pidusagePath].exports = originalPidusageExports;
        delete require.cache[pluginPath];
    });

    it('does not call pidusage before the interval elapses', function () {
        create();
        clock.tick(INTERVAL - 1);
        assert.strictEqual(pidusageStub.callCount, 0);
    });

    it('calls pidusage with process.pid when the interval fires', function () {
        create();
        fireUpdate();
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('updates _cpu from the ewma using cpu / 100', function () {
        create();
        fireUpdate();
        lastCallback()(null, { cpu: 80 });

        assert.strictEqual(plugin._cpu, plugin._ewma.value());
        assert.ok(plugin._cpu > 0);
        assert.ok(plugin._cpu <= 0.8 + 1e-9);
    });

    it('computes _reject from cpu, limit and max', function () {
        create({ limit: 0.2, max: 0.9 });
        fireUpdate();
        lastCallback()(null, { cpu: 70 });

        var expected = (plugin._cpu - 0.2) / (0.9 - 0.2);
        assert.ok(Math.abs(plugin._reject - expected) < 1e-12);
        assert.ok(plugin._reject > 0);
    });

    it('produces a negative _reject when cpu is under the limit', function () {
        create({ limit: 0.5, max: 1 });
        fireUpdate();
        lastCallback()(null, { cpu: 10 });

        assert.ok(plugin._reject < 0);
    });

    it('requeues itself after a successful sample', function () {
        create();
        fireUpdate();
        lastCallback()(null, { cpu: 10 });
        assert.strictEqual(pidusageStub.callCount, 1);

        fireUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('requeues itself and keeps state when pidusage errors', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var deltaBefore = plugin._timeoutDelta;
        var startBefore = plugin._timeoutStart;

        fireUpdate();
        lastCallback()(new Error('boom'), undefined);

        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);
        assert.strictEqual(plugin._timeoutStart, startBefore);

        fireUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('ignores stats with a non-number cpu but still requeues', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        fireUpdate();
        lastCallback()(null, { cpu: 'abc' });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);

        fireUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
        lastCallback()(null, {});
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);

        fireUpdate();
        assert.strictEqual(pidusageStub.callCount, 3);
    });

    it('ignores NaN cpu values and null stats', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        fireUpdate();
        lastCallback()(null, { cpu: NaN });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);

        fireUpdate();
        lastCallback()(null, null);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('records the timeout delta and resets _timeoutStart', function () {
        create();
        var start = plugin._timeoutStart;

        fireUpdate();
        // pidusage takes an extra 30ms to respond
        clock.tick(30);
        var now = Date.now();
        lastCallback()(null, { cpu: 30 });

        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutDelta, 30);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('computes the timeout delta relative to the previous update', function () {
        create();
        fireUpdate();
        lastCallback()(null, { cpu: 30 });
        var secondStart = plugin._timeoutStart;

        fireUpdate();
        clock.tick(5);
        var now = Date.now();
        lastCallback()(null, { cpu: 30 });

        assert.strictEqual(plugin._timeoutDelta, now - secondStart - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('smooths cpu over multiple samples', function () {
        create();
        fireUpdate();
        lastCallback()(null, { cpu: 100 });
        var first = plugin._cpu;

        fireUpdate();
        lastCallback()(null, { cpu: 0 });
        var second = plugin._cpu;

        assert.ok(second < first);
        assert.strictEqual(second, plugin._ewma.value());
    });
});
