var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var pidusagePath = require.resolve('pidusage');
    var originalPidusageExports;
    var fakePidusage;
    var clock;
    var plugin;
    var cpuUsageThrottle;

    var OPTS = { limit: 0.75, max: 1, interval: 500 };

    beforeEach(function () {
        // make sure pidusage is in the require cache, then replace its export
        require('pidusage');
        originalPidusageExports = require.cache[pidusagePath].exports;
        fakePidusage = sinon.stub();
        require.cache[pidusagePath].exports = fakePidusage;
        delete require.cache[pluginPath];

        clock = sinon.useFakeTimers(1000);

        cpuUsageThrottle = require('../lib/plugins/cpuUsageThrottle.js');
        plugin = cpuUsageThrottle({
            limit: OPTS.limit,
            max: OPTS.max,
            interval: OPTS.interval
        });
    });

    afterEach(function () {
        if (plugin && plugin._timeout) {
            clearTimeout(plugin._timeout);
        }
        clock.restore();
        require.cache[pidusagePath].exports = originalPidusageExports;
        delete require.cache[pluginPath];
    });

    function lastCallback() {
        var call = fakePidusage.lastCall;
        return call.args[1];
    }

    function useFakeEwma(value) {
        var fake = {
            insert: sinon.spy(),
            value: sinon.stub().returns(value)
        };
        plugin._ewma = fake;
        return fake;
    }

    it('is kicked off on construction with the current pid', function () {
        assert.strictEqual(fakePidusage.callCount, 1);
        assert.strictEqual(fakePidusage.firstCall.args[0], process.pid);
        assert.strictEqual(typeof fakePidusage.firstCall.args[1], 'function');
    });

    it('requeues itself via setTimeout after pidusage responds', function () {
        var cb = lastCallback();
        useFakeEwma(0.5);
        cb(null, { cpu: 50 });
        assert.ok(plugin._timeout, 'timeout should be set');
        assert.strictEqual(fakePidusage.callCount, 1);

        clock.tick(OPTS.interval);
        assert.strictEqual(fakePidusage.callCount, 2);
        assert.strictEqual(fakePidusage.lastCall.args[0], process.pid);
    });

    it('requeues even when pidusage returns an error', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0.5);
        cb(new Error('boom'), undefined);
        assert.ok(plugin._timeout);
        assert.strictEqual(ewma.insert.callCount, 0);

        clock.tick(OPTS.interval);
        assert.strictEqual(fakePidusage.callCount, 2);
    });

    it('does not update state when stat is missing', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0.9);
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var startBefore = plugin._timeoutStart;
        var deltaBefore = plugin._timeoutDelta;

        cb(null, undefined);

        assert.strictEqual(ewma.insert.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(plugin._timeoutStart, startBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);
        assert.ok(plugin._timeout);
    });

    it('does not update state when stat.cpu is not a number', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0.9);
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        cb(null, { cpu: '50' });

        assert.strictEqual(ewma.insert.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.ok(plugin._timeout);
    });

    it('does not update state when stat.cpu is NaN', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0.9);
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        cb(null, { cpu: NaN });

        assert.strictEqual(ewma.insert.callCount, 0);
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.ok(plugin._timeout);
    });

    it('inserts cpu/100 into the ewma and stores its value', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0.8);

        cb(null, { cpu: 80 });

        assert.strictEqual(ewma.insert.callCount, 1);
        assert.strictEqual(ewma.insert.firstCall.args[0], 0.8);
        assert.strictEqual(plugin._cpu, 0.8);
    });

    it('computes _reject from cpu, limit and max', function () {
        var cb = lastCallback();
        useFakeEwma(0.875);

        cb(null, { cpu: 87.5 });

        var expected = (0.875 - OPTS.limit) / (OPTS.max - OPTS.limit);
        assert.strictEqual(plugin._reject, expected);
        assert.ok(Math.abs(plugin._reject - 0.5) < 1e-9);
    });

    it('produces a negative _reject when cpu is below the limit', function () {
        var cb = lastCallback();
        useFakeEwma(0.5);

        cb(null, { cpu: 50 });

        assert.ok(plugin._reject < 0);
        assert.strictEqual(
            plugin._reject,
            (0.5 - OPTS.limit) / (OPTS.max - OPTS.limit)
        );
    });

    it('computes _reject of 1 when cpu is at max', function () {
        var cb = lastCallback();
        useFakeEwma(1);

        cb(null, { cpu: 100 });

        assert.strictEqual(plugin._reject, 1);
    });

    it('updates _timeoutDelta and _timeoutStart', function () {
        var cb = lastCallback();
        useFakeEwma(0.5);
        var startBefore = plugin._timeoutStart;

        clock.tick(700);
        var now = Date.now();
        cb(null, { cpu: 50 });

        assert.strictEqual(
            plugin._timeoutDelta,
            now - startBefore - OPTS.interval
        );
        assert.strictEqual(plugin._timeoutDelta, 200);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('accepts cpu of 0 as a valid reading', function () {
        var cb = lastCallback();
        var ewma = useFakeEwma(0);

        cb(null, { cpu: 0 });

        assert.strictEqual(ewma.insert.callCount, 1);
        assert.strictEqual(ewma.insert.firstCall.args[0], 0);
        assert.strictEqual(plugin._cpu, 0);
    });

    it('uses the real ewma when not replaced', function () {
        var cb = lastCallback();

        cb(null, { cpu: 50 });

        assert.strictEqual(typeof plugin._cpu, 'number');
        assert.strictEqual(plugin._cpu, plugin._ewma.value());
        assert.strictEqual(
            plugin._reject,
            (plugin._cpu - OPTS.limit) / (OPTS.max - OPTS.limit)
        );
    });
});
