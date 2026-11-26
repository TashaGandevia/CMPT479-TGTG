'use strict';

var assert = require('assert');
var path = require('path');
var sinon = require('sinon');

var PLUGIN_PATH = path.resolve(__dirname, '../lib/plugins/cpuUsageThrottle.js');
var PIDUSAGE_PATH = require.resolve('pidusage');

describe('cpuUsageThrottle updateReject', function() {
    var clock;
    var pidusageStub;
    var origPidusageCache;
    var origPluginCache;
    var cpuUsageThrottle;
    var plugin;

    var INTERVAL = 100;
    var LIMIT = 0.5;
    var MAX = 1;

    function fakeEwma(value) {
        return {
            insert: sinon.stub(),
            value: sinon.stub().returns(value)
        };
    }

    // Fire the interval timer so updateReject runs and calls pidusage
    function triggerUpdate() {
        clock.tick(INTERVAL);
    }

    before(function() {
        origPidusageCache = require.cache[PIDUSAGE_PATH];
        origPluginCache = require.cache[PLUGIN_PATH];
    });

    beforeEach(function() {
        clock = sinon.useFakeTimers(1000000);
        pidusageStub = sinon.stub();

        require.cache[PIDUSAGE_PATH] = {
            id: PIDUSAGE_PATH,
            filename: PIDUSAGE_PATH,
            loaded: true,
            exports: pidusageStub
        };
        delete require.cache[PLUGIN_PATH];
        cpuUsageThrottle = require(PLUGIN_PATH);

        plugin = cpuUsageThrottle({
            limit: LIMIT,
            max: MAX,
            interval: INTERVAL
        });
    });

    afterEach(function() {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        clock.restore();
        delete require.cache[PLUGIN_PATH];
        if (origPluginCache) {
            require.cache[PLUGIN_PATH] = origPluginCache;
        }
        if (origPidusageCache) {
            require.cache[PIDUSAGE_PATH] = origPidusageCache;
        } else {
            delete require.cache[PIDUSAGE_PATH];
        }
    });

    it('calls pidusage with the current process pid on each interval', function() {
        assert.strictEqual(pidusageStub.callCount, 0);
        triggerUpdate();
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('requeues itself when pidusage returns an error and no stat', function() {
        plugin._ewma = fakeEwma(0.9);
        triggerUpdate();
        var cb = pidusageStub.firstCall.args[1];
        cb(new Error('boom'), undefined);

        assert.strictEqual(plugin._ewma.insert.callCount, 0);
        assert.strictEqual(plugin._reject, 0);
        assert.strictEqual(plugin._cpu, 0);

        // requeued: next interval triggers another pidusage call
        triggerUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('does not update state when stat.cpu is not a number', function() {
        plugin._ewma = fakeEwma(0.9);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: '50' });

        assert.strictEqual(plugin._ewma.insert.callCount, 0);
        assert.strictEqual(plugin._reject, 0);
        assert.strictEqual(plugin._cpu, 0);

        triggerUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('does not update state when stat.cpu is NaN', function() {
        plugin._ewma = fakeEwma(0.9);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: NaN });

        assert.strictEqual(plugin._ewma.insert.callCount, 0);
        assert.strictEqual(plugin._reject, 0);
        assert.strictEqual(plugin._cpu, 0);

        triggerUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('does not update state when stat is null', function() {
        plugin._ewma = fakeEwma(0.9);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, null);

        assert.strictEqual(plugin._ewma.insert.callCount, 0);
        assert.strictEqual(plugin._reject, 0);
    });

    it('inserts cpu / 100 into the ewma and stores the ewma value as _cpu', function() {
        plugin._ewma = fakeEwma(0.75);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 80 });

        assert.strictEqual(plugin._ewma.insert.callCount, 1);
        assert.strictEqual(plugin._ewma.insert.firstCall.args[0], 0.8);
        assert.strictEqual(plugin._cpu, 0.75);
    });

    it('computes a positive _reject when cpu is above the limit', function() {
        plugin._ewma = fakeEwma(0.75);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 75 });

        // (0.75 - 0.5) / (1 - 0.5)
        assert.strictEqual(plugin._reject, 0.5);
    });

    it('computes a negative _reject when cpu is below the limit', function() {
        plugin._ewma = fakeEwma(0.25);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 25 });

        // (0.25 - 0.5) / 0.5
        assert.strictEqual(plugin._reject, -0.5);
    });

    it('computes _reject of 1 when cpu is at max', function() {
        plugin._ewma = fakeEwma(1);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 100 });

        assert.strictEqual(plugin._reject, 1);
    });

    it('accepts a cpu value of 0', function() {
        plugin._ewma = fakeEwma(0);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 0 });

        assert.strictEqual(plugin._ewma.insert.callCount, 1);
        assert.strictEqual(plugin._ewma.insert.firstCall.args[0], 0);
        assert.strictEqual(plugin._cpu, 0);
        assert.strictEqual(plugin._reject, -1);
    });

    it('computes _timeoutDelta and resets _timeoutStart', function() {
        plugin._ewma = fakeEwma(0.6);
        var start = plugin._timeoutStart;
        triggerUpdate();
        // pidusage takes an extra 30ms to respond
        clock.tick(30);
        pidusageStub.firstCall.args[1](null, { cpu: 60 });

        var now = Date.now();
        assert.strictEqual(plugin._timeoutDelta, now - start - INTERVAL);
        assert.strictEqual(plugin._timeoutDelta, 30);
        assert.strictEqual(plugin._timeoutStart, now);
    });

    it('has a _timeoutDelta of 0 when pidusage responds immediately', function() {
        plugin._ewma = fakeEwma(0.6);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 60 });

        assert.strictEqual(plugin._timeoutDelta, 0);
    });

    it('does not change _timeoutDelta/_timeoutStart when stat is invalid', function() {
        plugin._ewma = fakeEwma(0.6);
        var start = plugin._timeoutStart;
        var delta = plugin._timeoutDelta;
        triggerUpdate();
        clock.tick(30);
        pidusageStub.firstCall.args[1](new Error('x'), null);

        assert.strictEqual(plugin._timeoutStart, start);
        assert.strictEqual(plugin._timeoutDelta, delta);
    });

    it('schedules a new timeout (_timeout) after each pidusage callback', function() {
        plugin._ewma = fakeEwma(0.6);
        triggerUpdate();
        var before = plugin._timeout;
        pidusageStub.firstCall.args[1](null, { cpu: 60 });
        assert.ok(plugin._timeout);
        assert.notStrictEqual(plugin._timeout, before);

        triggerUpdate();
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('stops updating after close()', function() {
        plugin._ewma = fakeEwma(0.6);
        triggerUpdate();
        pidusageStub.firstCall.args[1](null, { cpu: 60 });
        plugin.close();

        clock.tick(INTERVAL * 5);
        assert.strictEqual(pidusageStub.callCount, 1);
    });
});
