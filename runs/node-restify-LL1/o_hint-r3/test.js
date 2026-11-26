var assert = require('assert');
var sinon = require('sinon');

var PIDUSAGE_PATH = require.resolve('pidusage');
var PLUGIN_PATH = require.resolve('../lib/plugins/cpuUsageThrottle.js');

describe('cpuUsageThrottle updateReject', function () {
    var clock;
    var pidusageCalls;
    var savedPidusage;
    var plugin;
    var fakeEwma;

    var LIMIT = 0.5;
    var MAX = 1;
    var INTERVAL = 500;

    beforeEach(function () {
        clock = sinon.useFakeTimers(1000000);
        pidusageCalls = [];

        savedPidusage = require.cache[PIDUSAGE_PATH];
        var fakePidusage = function (pid, cb) {
            pidusageCalls.push({ pid: pid, cb: cb });
        };
        require.cache[PIDUSAGE_PATH] = {
            id: PIDUSAGE_PATH,
            filename: PIDUSAGE_PATH,
            loaded: true,
            exports: fakePidusage
        };
        delete require.cache[PLUGIN_PATH];

        var createPlugin = require(PLUGIN_PATH);
        plugin = createPlugin({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL,
            halfLife: 250
        });

        // Replace the EWMA with a deterministic fake
        fakeEwma = {
            inserted: [],
            current: 0,
            insert: function (x) {
                this.inserted.push(x);
            },
            value: function () {
                return this.current;
            }
        };
        plugin._ewma = fakeEwma;
        plugin._timeoutStart = Date.now();
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        if (plugin && plugin._timeout) {
            clearTimeout(plugin._timeout);
        }
        clock.restore();
        delete require.cache[PLUGIN_PATH];
        if (savedPidusage) {
            require.cache[PIDUSAGE_PATH] = savedPidusage;
        } else {
            delete require.cache[PIDUSAGE_PATH];
        }
    });

    // Fires the interval timer so updateReject runs, returns the pidusage
    // callback of the most recent call.
    function fireUpdate(ms) {
        var before = pidusageCalls.length;
        clock.tick(ms === undefined ? INTERVAL : ms);
        assert.ok(
            pidusageCalls.length > before,
            'pidusage should have been called'
        );
        return pidusageCalls[pidusageCalls.length - 1];
    }

    it('calls pidusage with the current process pid', function () {
        var call = fireUpdate();
        assert.strictEqual(call.pid, process.pid);
        assert.strictEqual(typeof call.cb, 'function');
    });

    it('updates _cpu and _reject from the pidusage stat', function () {
        var call = fireUpdate();
        fakeEwma.current = 0.75;
        call.cb(null, { cpu: 75 });

        assert.deepStrictEqual(fakeEwma.inserted, [0.75]);
        assert.strictEqual(plugin._cpu, 0.75);
        assert.ok(
            Math.abs(plugin._reject - (0.75 - LIMIT) / (MAX - LIMIT)) < 1e-9
        );
        assert.ok(Math.abs(plugin._reject - 0.5) < 1e-9);
    });

    it('divides cpu by 100 before inserting into the EWMA', function () {
        var call = fireUpdate();
        fakeEwma.current = 0.2;
        call.cb(null, { cpu: 20 });
        assert.deepStrictEqual(fakeEwma.inserted, [0.2]);
    });

    it('produces a negative _reject when under the limit', function () {
        var call = fireUpdate();
        fakeEwma.current = 0.25;
        call.cb(null, { cpu: 25 });
        assert.ok(plugin._reject < 0);
        assert.ok(Math.abs(plugin._reject - -0.5) < 1e-9);
    });

    it('produces _reject of 1 when cpu equals max', function () {
        var call = fireUpdate();
        fakeEwma.current = MAX;
        call.cb(null, { cpu: 100 });
        assert.ok(Math.abs(plugin._reject - 1) < 1e-9);
    });

    it('requeues itself after a successful stat', function () {
        var call = fireUpdate();
        fakeEwma.current = 0.6;
        call.cb(null, { cpu: 60 });

        var before = pidusageCalls.length;
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, before + 1);
    });

    it('requeues itself and keeps state when pidusage errors', function () {
        var call = fireUpdate();
        var prevCpu = plugin._cpu;
        var prevReject = plugin._reject;
        var prevDelta = plugin._timeoutDelta;
        var prevStart = plugin._timeoutStart;

        call.cb(new Error('boom'), undefined);

        assert.strictEqual(fakeEwma.inserted.length, 0);
        assert.strictEqual(plugin._cpu, prevCpu);
        assert.strictEqual(plugin._reject, prevReject);
        assert.strictEqual(plugin._timeoutDelta, prevDelta);
        assert.strictEqual(plugin._timeoutStart, prevStart);

        var before = pidusageCalls.length;
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, before + 1);
    });

    it('ignores a missing stat', function () {
        var call = fireUpdate();
        var prevReject = plugin._reject;
        call.cb(null, null);
        assert.strictEqual(fakeEwma.inserted.length, 0);
        assert.strictEqual(plugin._reject, prevReject);
    });

    it('ignores a stat whose cpu is not a number', function () {
        var call = fireUpdate();
        var prevReject = plugin._reject;
        call.cb(null, { cpu: '50' });
        assert.strictEqual(fakeEwma.inserted.length, 0);
        assert.strictEqual(plugin._reject, prevReject);
    });

    it('ignores a stat whose cpu is NaN', function () {
        var call = fireUpdate();
        var prevReject = plugin._reject;
        var prevCpu = plugin._cpu;
        call.cb(null, { cpu: NaN });
        assert.strictEqual(fakeEwma.inserted.length, 0);
        assert.strictEqual(plugin._reject, prevReject);
        assert.strictEqual(plugin._cpu, prevCpu);
    });

    it('still requeues when stat is invalid', function () {
        var call = fireUpdate();
        call.cb(null, { cpu: NaN });
        var before = pidusageCalls.length;
        clock.tick(INTERVAL);
        assert.strictEqual(pidusageCalls.length, before + 1);
    });

    it('computes _timeoutDelta and resets _timeoutStart', function () {
        var start = plugin._timeoutStart;
        // Timer fires at INTERVAL, pidusage "takes" 30ms more to respond
        var call = fireUpdate(INTERVAL);
        clock.tick(30);
        fakeEwma.current = 0.6;
        call.cb(null, { cpu: 60 });

        var now = Date.now();
        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutDelta, 30);
        assert.strictEqual(plugin._timeoutStart, now);
    });
});
