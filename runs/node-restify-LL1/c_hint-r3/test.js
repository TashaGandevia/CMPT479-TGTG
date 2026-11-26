'use strict';

var assert = require('assert');
var path = require('path');
var sinon = require('sinon');

var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
var pidusagePath = require.resolve('pidusage');

describe('cpuUsageThrottle updateReject', function () {
    var clock;
    var pidusageStub;
    var origPidusageCache;
    var origPluginCache;
    var plugins;

    function createPlugin(opts) {
        delete require.cache[pluginPath];
        var factory = require(pluginPath);
        var p = factory(
            opts || { limit: 0.1, max: 0.2, interval: 100 }
        );
        plugins.push(p);
        return p;
    }

    function callbackAt(n) {
        return pidusageStub.getCall(n).args[1];
    }

    beforeEach(function () {
        plugins = [];
        clock = sinon.useFakeTimers(1000000);
        pidusageStub = sinon.stub();
        origPidusageCache = require.cache[pidusagePath];
        origPluginCache = require.cache[pluginPath];
        require.cache[pidusagePath] = {
            id: pidusagePath,
            filename: pidusagePath,
            loaded: true,
            exports: pidusageStub
        };
    });

    afterEach(function () {
        plugins.forEach(function (p) {
            if (typeof p.close === 'function') {
                p.close();
            }
            clearTimeout(p._timeout);
        });
        clock.restore();
        if (origPidusageCache) {
            require.cache[pidusagePath] = origPidusageCache;
        } else {
            delete require.cache[pidusagePath];
        }
        if (origPluginCache) {
            require.cache[pluginPath] = origPluginCache;
        } else {
            delete require.cache[pluginPath];
        }
    });

    it('should call pidusage with the current pid on startup', function () {
        createPlugin();
        assert.strictEqual(pidusageStub.callCount, 1);
        assert.strictEqual(pidusageStub.firstCall.args[0], process.pid);
        assert.strictEqual(typeof pidusageStub.firstCall.args[1], 'function');
    });

    it('should update _cpu from the ewma and compute _reject', function () {
        var p = createPlugin({ limit: 0.1, max: 0.3, interval: 100 });
        callbackAt(0)(null, { cpu: 20 });

        var expectedCpu = p._ewma.value();
        assert.strictEqual(p._cpu, expectedCpu);
        assert.ok(expectedCpu > 0);
        var expectedReject = (expectedCpu - 0.1) / (0.3 - 0.1);
        assert.strictEqual(p._reject, expectedReject);
    });

    it('should produce a negative _reject when cpu is below the limit', function () {
        var p = createPlugin({ limit: 0.5, max: 0.9, interval: 100 });
        callbackAt(0)(null, { cpu: 1 });
        assert.ok(p._reject < 0);
    });

    it('should divide the cpu percent by 100 before inserting', function () {
        var p = createPlugin();
        var spy = sinon.spy(p._ewma, 'insert');
        callbackAt(0)(null, { cpu: 50 });
        assert.strictEqual(spy.callCount, 1);
        assert.strictEqual(spy.firstCall.args[0], 0.5);
    });

    it('should reschedule itself after a successful stat', function () {
        createPlugin();
        callbackAt(0)(null, { cpu: 10 });
        assert.strictEqual(pidusageStub.callCount, 1);
        clock.tick(100);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('should reschedule and not change state when pidusage errors', function () {
        var p = createPlugin();
        var insertSpy = sinon.spy(p._ewma, 'insert');
        var cpuBefore = p._cpu;
        var rejectBefore = p._reject;
        var deltaBefore = p._timeoutDelta;

        callbackAt(0)(new Error('boom'), undefined);

        assert.strictEqual(insertSpy.callCount, 0);
        assert.strictEqual(p._cpu, cpuBefore);
        assert.strictEqual(p._reject, rejectBefore);
        assert.strictEqual(p._timeoutDelta, deltaBefore);
        assert.ok(p._timeout);

        clock.tick(100);
        assert.strictEqual(pidusageStub.callCount, 2);
    });

    it('should ignore stats with non-numeric or NaN cpu', function () {
        var p = createPlugin();
        var insertSpy = sinon.spy(p._ewma, 'insert');

        callbackAt(0)(null, { cpu: 'abc' });
        assert.strictEqual(insertSpy.callCount, 0);

        clock.tick(100);
        assert.strictEqual(pidusageStub.callCount, 2);
        callbackAt(1)(null, { cpu: NaN });
        assert.strictEqual(insertSpy.callCount, 0);

        clock.tick(100);
        assert.strictEqual(pidusageStub.callCount, 3);
        callbackAt(2)(null, {});
        assert.strictEqual(insertSpy.callCount, 0);

        clock.tick(100);
        assert.strictEqual(pidusageStub.callCount, 4);
        callbackAt(3)(null, null);
        assert.strictEqual(insertSpy.callCount, 0);

        assert.strictEqual(p._cpu, 0);
        assert.strictEqual(p._reject, 0);
    });

    it('should accept a cpu value of 0', function () {
        var p = createPlugin();
        var insertSpy = sinon.spy(p._ewma, 'insert');
        callbackAt(0)(null, { cpu: 0 });
        assert.strictEqual(insertSpy.callCount, 1);
        assert.strictEqual(insertSpy.firstCall.args[0], 0);
    });

    it('should compute _timeoutDelta and reset _timeoutStart', function () {
        var p = createPlugin({ limit: 0.1, max: 0.2, interval: 100 });
        var start = p._timeoutStart;

        // Callback fires 30ms after creation, interval is 100
        clock.tick(30);
        callbackAt(0)(null, { cpu: 10 });
        assert.strictEqual(p._timeoutDelta, 30 - 100);
        assert.strictEqual(p._timeoutStart, start + 30);

        // Next pidusage call is scheduled at +100ms; respond 150ms later
        clock.tick(150);
        assert.strictEqual(pidusageStub.callCount, 2);
        callbackAt(1)(null, { cpu: 10 });
        assert.strictEqual(p._timeoutDelta, 150 - 100);
        assert.strictEqual(p._timeoutStart, start + 180);
    });

    it('should not update _timeoutStart when stat is invalid', function () {
        var p = createPlugin();
        var start = p._timeoutStart;
        clock.tick(50);
        callbackAt(0)(new Error('x'));
        assert.strictEqual(p._timeoutStart, start);
    });
});
