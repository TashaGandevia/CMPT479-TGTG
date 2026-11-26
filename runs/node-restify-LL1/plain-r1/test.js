'use strict';

var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pidusagePath = require.resolve('pidusage');
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var originalPidusageExports;
    var pidusageStub;
    var clock;
    var plugin;
    var cpuUsageThrottle;

    var OPTS = { limit: 0.2, max: 0.8, interval: 100 };

    function fakeEwma(value) {
        return {
            insert: sinon.stub(),
            value: sinon.stub().returns(value)
        };
    }

    beforeEach(function () {
        // make sure pidusage is loaded so there is a cache entry to patch
        require('pidusage');
        originalPidusageExports = require.cache[pidusagePath].exports;
        pidusageStub = sinon.stub();
        require.cache[pidusagePath].exports = pidusageStub;

        delete require.cache[pluginPath];
        clock = sinon.useFakeTimers();
        cpuUsageThrottle = require('../lib/plugins/cpuUsageThrottle.js');
        plugin = cpuUsageThrottle(OPTS);
    });

    afterEach(function () {
        if (plugin) {
            clearTimeout(plugin._timeout);
        }
        clock.restore();
        require.cache[pidusagePath].exports = originalPidusageExports;
        delete require.cache[pluginPath];
    });

    it('calls pidusage with the current pid when plugin is created', function () {
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('updates _cpu and _reject from a valid stat', function () {
        plugin._ewma = fakeEwma(0.5);
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 50 });

        assert.ok(plugin._ewma.insert.calledOnce);
        assert.strictEqual(plugin._ewma.insert.firstCall.args[0], 0.5);
        assert.strictEqual(plugin._cpu, 0.5);
        var expected = (0.5 - OPTS.limit) / (OPTS.max - OPTS.limit);
        assert.ok(Math.abs(plugin._reject - expected) < 1e-9);
    });

    it('produces a negative _reject when cpu is under the limit', function () {
        plugin._ewma = fakeEwma(0.1);
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 10 });

        assert.strictEqual(plugin._cpu, 0.1);
        assert.ok(plugin._reject < 0);
    });

    it('produces _reject of 1 when cpu equals max', function () {
        plugin._ewma = fakeEwma(OPTS.max);
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 80 });

        assert.ok(Math.abs(plugin._reject - 1) < 1e-9);
    });

    it('requeues itself after a successful stat', function () {
        plugin._ewma = fakeEwma(0.5);
        var cb = pidusageStub.firstCall.args[1];
        cb(null, { cpu: 50 });

        assert.ok(plugin._timeout);
        assert.strictEqual(pidusageStub.callCount, 1);

        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageStub.callCount, 2);
        assert.strictEqual(pidusageStub.secondCall.args[0], process.pid);
    });

    it('requeues itself when pidusage returns an error', function () {
        plugin._ewma = fakeEwma(0.5);
        var cb = pidusageStub.firstCall.args[1];
        var rejectBefore = plugin._reject;
        var cpuBefore = plugin._cpu;

        cb(new Error('boom'), undefined);

        assert.ok(plugin._timeout);
        assert.ok(plugin._ewma.insert.notCalled);
        assert.strictEqual(plugin._reject, rejectBefore);
        assert.strictEqual(plugin._cpu, cpuBefore);

        clock.tick(OPTS.interval);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    [
        ['undefined stat', undefined],
        ['null stat', null],
        ['empty stat', {}],
        ['string cpu', { cpu: '50' }],
        ['NaN cpu', { cpu: NaN }]
    ].forEach(function (c) {
        it('makes no decisions for ' + c[0], function () {
            plugin._ewma = fakeEwma(0.9);
            var cb = pidusageStub.firstCall.args[1];
            var rejectBefore = plugin._reject;
            var cpuBefore = plugin._cpu;
            var deltaBefore = plugin._timeoutDelta;
            var startBefore = plugin._timeoutStart;

            clock.tick(50);
            cb(null, c[1]);

            assert.ok(plugin._ewma.insert.notCalled);
            assert.strictEqual(plugin._reject, rejectBefore);
            assert.strictEqual(plugin._cpu, cpuBefore);
            assert.strictEqual(plugin._timeoutDelta, deltaBefore);
            assert.strictEqual(plugin._timeoutStart, startBefore);
            // still requeued
            clock.tick(OPTS.interval);
            assert.strictEqual(pidusageStub.callCount, 2);
        });
    });

    it('accepts cpu of 0', function () {
        plugin._ewma = fakeEwma(0);
        var cb = pidusageStub.firstCall.args[1];

        cb(null, { cpu: 0 });

        assert.ok(plugin._ewma.insert.calledOnce);
        assert.strictEqual(plugin._ewma.insert.firstCall.args[0], 0);
        assert.strictEqual(plugin._cpu, 0);
        assert.ok(plugin._reject < 0);
    });

    it('computes _timeoutDelta and resets _timeoutStart', function () {
        plugin._ewma = fakeEwma(0.5);
        plugin._timeoutStart = Date.now();
        var start = plugin._timeoutStart;
        var cb = pidusageStub.firstCall.args[1];

        clock.tick(130);
        cb(null, { cpu: 50 });

        assert.strictEqual(plugin._timeoutDelta, 130 - OPTS.interval);
        assert.strictEqual(plugin._timeoutStart, start + 130);
    });

    it('computes a zero _timeoutDelta when on schedule', function () {
        plugin._ewma = fakeEwma(0.5);
        plugin._timeoutStart = Date.now();
        var cb = pidusageStub.firstCall.args[1];

        clock.tick(OPTS.interval);
        cb(null, { cpu: 50 });

        assert.strictEqual(plugin._timeoutDelta, 0);
    });
});
