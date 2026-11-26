var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var PLUGIN_PATH = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var PIDUSAGE_PATH = require.resolve('pidusage');
    var originalPidusageEntry;
    var clock;
    var pidusageCalls;
    var plugin;

    var LIMIT = 0.5;
    var MAX = 1;
    var INTERVAL = 100;

    function loadPlugin() {
        delete require.cache[PLUGIN_PATH];
        return require(PLUGIN_PATH);
    }

    function create() {
        var factory = loadPlugin();
        plugin = factory({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL,
            halfLife: 250
        });
        return plugin;
    }

    function lastCall() {
        return pidusageCalls[pidusageCalls.length - 1];
    }

    beforeEach(function () {
        // make sure pidusage is loaded so there is a cache entry to replace
        require('pidusage');
        originalPidusageEntry = require.cache[PIDUSAGE_PATH].exports;
        pidusageCalls = [];
        require.cache[PIDUSAGE_PATH].exports = function fakePidusage(pid, cb) {
            pidusageCalls.push({ pid: pid, cb: cb });
        };
        clock = sinon.useFakeTimers();
    });

    afterEach(function () {
        if (plugin && plugin._timeout) {
            clearTimeout(plugin._timeout);
        }
        plugin = null;
        clock.restore();
        require.cache[PIDUSAGE_PATH].exports = originalPidusageEntry;
        delete require.cache[PLUGIN_PATH];
    });

    it('should call pidusage with the current process pid on creation', function () {
        create();
        assert.strictEqual(pidusageCalls.length, 1);
        assert.strictEqual(pidusageCalls[0].pid, process.pid);
        assert.strictEqual(typeof pidusageCalls[0].cb, 'function');
    });

    it('should update _cpu and _reject on valid stats', function () {
        create();
        clock.tick(INTERVAL);
        // the tick above may have triggered more pidusage calls; use latest
        var call = lastCall();
        call.cb(null, { cpu: 90 });

        assert.strictEqual(typeof plugin._cpu, 'number');
        assert.ok(!Number.isNaN(plugin._cpu));
        assert.ok(plugin._cpu > 0);
        assert.ok(plugin._cpu <= 0.9 + 1e-9);
        var expected = (plugin._cpu - LIMIT) / (MAX - LIMIT);
        assert.ok(Math.abs(plugin._reject - expected) < 1e-12);
    });

    it('should yield a negative _reject when cpu is below the limit', function () {
        create();
        clock.tick(INTERVAL);
        lastCall().cb(null, { cpu: 10 });

        assert.ok(plugin._cpu < LIMIT);
        assert.ok(plugin._reject < 0);
    });

    it('should reschedule itself after a successful stat', function () {
        create();
        var before = pidusageCalls.length;
        var oldTimeout = plugin._timeout;
        lastCall().cb(null, { cpu: 20 });
        assert.ok(plugin._timeout);
        assert.notStrictEqual(plugin._timeout, oldTimeout);

        clock.tick(INTERVAL);
        assert.ok(pidusageCalls.length > before);
    });

    it('should reschedule and keep state when pidusage errors', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var before = pidusageCalls.length;

        lastCall().cb(new Error('boom'), undefined);

        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.ok(plugin._timeout);

        clock.tick(INTERVAL);
        assert.ok(pidusageCalls.length > before);
    });

    it('should ignore stats with a non-numeric cpu', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;

        lastCall().cb(null, { cpu: '50' });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);

        lastCall().cb(null, {});
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);
    });

    it('should ignore stats with NaN cpu and still reschedule', function () {
        create();
        var cpuBefore = plugin._cpu;
        var rejectBefore = plugin._reject;
        var before = pidusageCalls.length;

        lastCall().cb(null, { cpu: NaN });
        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._reject, rejectBefore);

        clock.tick(INTERVAL);
        assert.ok(pidusageCalls.length > before);
    });

    it('should ignore a missing stat', function () {
        create();
        var cpuBefore = plugin._cpu;
        var startBefore = plugin._timeoutStart;
        var deltaBefore = plugin._timeoutDelta;

        lastCall().cb(null, null);

        assert.strictEqual(plugin._cpu, cpuBefore);
        assert.strictEqual(plugin._timeoutStart, startBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);
    });

    it('should compute _timeoutDelta and update _timeoutStart', function () {
        create();
        clock.tick(INTERVAL + 10);
        var call = lastCall();
        var start = plugin._timeoutStart;

        clock.tick(40);
        var now = Date.now();
        call.cb(null, { cpu: 60 });

        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('should not change _timeoutDelta when stats are invalid', function () {
        create();
        clock.tick(INTERVAL + 25);
        var startBefore = plugin._timeoutStart;
        var deltaBefore = plugin._timeoutDelta;

        lastCall().cb(null, { cpu: undefined });

        assert.strictEqual(plugin._timeoutStart, startBefore);
        assert.strictEqual(plugin._timeoutDelta, deltaBefore);
    });
});
