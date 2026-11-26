var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pidusagePath = require.resolve('pidusage');
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var originalPidusageEntry;
    var originalPluginEntry;
    var pidusageCalls;
    var clock;
    var plugin;
    var cpuUsageThrottle;

    function fakePidusage(pid, cb) {
        pidusageCalls.push({ pid: pid, cb: cb });
    }

    function makePlugin(opts) {
        plugin = cpuUsageThrottle(
            opts || { limit: 0.5, max: 1.0, interval: 1000 }
        );
        return plugin;
    }

    beforeEach(function () {
        pidusageCalls = [];
        require('pidusage'); // make sure it is in the cache
        originalPidusageEntry = require.cache[pidusagePath];
        originalPluginEntry = require.cache[pluginPath];

        require.cache[pidusagePath] = {
            id: pidusagePath,
            filename: pidusagePath,
            loaded: true,
            exports: fakePidusage
        };
        delete require.cache[pluginPath];
        cpuUsageThrottle = require('../lib/plugins/cpuUsageThrottle.js');

        clock = sinon.useFakeTimers();
    });

    afterEach(function () {
        if (plugin && typeof plugin.close === 'function') {
            plugin.close();
        }
        plugin = null;
        clock.restore();
        require.cache[pidusagePath] = originalPidusageEntry;
        if (originalPluginEntry) {
            require.cache[pluginPath] = originalPluginEntry;
        } else {
            delete require.cache[pluginPath];
        }
    });

    it('is invoked on plugin creation with the current pid', function () {
        makePlugin();
        assert.strictEqual(pidusageCalls.length, 1);
        assert.strictEqual(pidusageCalls[0].pid, process.pid);
    });

    it('requeues itself after a successful stat', function () {
        makePlugin();
        pidusageCalls[0].cb(null, { cpu: 10 });
        assert.strictEqual(pidusageCalls.length, 1);
        clock.tick(1000);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('requeues itself even when pidusage errors', function () {
        makePlugin();
        pidusageCalls[0].cb(new Error('boom'), undefined);
        clock.tick(1000);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('does not update state when stat is missing', function () {
        makePlugin();
        var insert = sinon.stub();
        plugin._ewma = { insert: insert, value: sinon.stub().returns(0.9) };
        plugin._cpu = 0.1;
        plugin._reject = 0.2;
        pidusageCalls[0].cb(new Error('x'), undefined);
        assert.strictEqual(insert.called, false);
        assert.strictEqual(plugin._cpu, 0.1);
        assert.strictEqual(plugin._reject, 0.2);
    });

    it('does not update state when cpu is NaN', function () {
        makePlugin();
        var insert = sinon.stub();
        plugin._ewma = { insert: insert, value: sinon.stub().returns(0.9) };
        plugin._cpu = 0.1;
        plugin._reject = 0.2;
        pidusageCalls[0].cb(null, { cpu: NaN });
        assert.strictEqual(insert.called, false);
        assert.strictEqual(plugin._cpu, 0.1);
        assert.strictEqual(plugin._reject, 0.2);
    });

    it('does not update state when cpu is not a number', function () {
        makePlugin();
        var insert = sinon.stub();
        plugin._ewma = { insert: insert, value: sinon.stub().returns(0.9) };
        plugin._cpu = 0.1;
        pidusageCalls[0].cb(null, { cpu: '50' });
        assert.strictEqual(insert.called, false);
        assert.strictEqual(plugin._cpu, 0.1);
    });

    it('still requeues when stat is invalid', function () {
        makePlugin();
        pidusageCalls[0].cb(null, { cpu: NaN });
        clock.tick(1000);
        assert.strictEqual(pidusageCalls.length, 2);
    });

    it('inserts cpu/100 into the ewma and stores its value', function () {
        makePlugin();
        var insert = sinon.stub();
        plugin._ewma = { insert: insert, value: sinon.stub().returns(0.75) };
        pidusageCalls[0].cb(null, { cpu: 80 });
        assert.strictEqual(insert.calledOnce, true);
        assert.strictEqual(insert.firstCall.args[0], 0.8);
        assert.strictEqual(plugin._cpu, 0.75);
    });

    it('computes reject proportion from cpu, limit and max', function () {
        makePlugin({ limit: 0.5, max: 1.0, interval: 1000 });
        plugin._ewma = {
            insert: sinon.stub(),
            value: sinon.stub().returns(0.75)
        };
        pidusageCalls[0].cb(null, { cpu: 75 });
        assert.strictEqual(plugin._reject, 0.5);
    });

    it('produces a negative reject when under the limit', function () {
        makePlugin({ limit: 0.5, max: 1.0, interval: 1000 });
        plugin._ewma = {
            insert: sinon.stub(),
            value: sinon.stub().returns(0.25)
        };
        pidusageCalls[0].cb(null, { cpu: 25 });
        assert.ok(plugin._reject < 0);
        assert.strictEqual(plugin._reject, -0.5);
    });

    it('produces reject of 1 when cpu equals max', function () {
        makePlugin({ limit: 0.5, max: 1.0, interval: 1000 });
        plugin._ewma = {
            insert: sinon.stub(),
            value: sinon.stub().returns(1.0)
        };
        pidusageCalls[0].cb(null, { cpu: 100 });
        assert.strictEqual(plugin._reject, 1);
    });

    it('records timeoutDelta and resets timeoutStart', function () {
        makePlugin({ limit: 0.5, max: 1.0, interval: 1000 });
        plugin._ewma = {
            insert: sinon.stub(),
            value: sinon.stub().returns(0.5)
        };
        plugin._timeoutStart = Date.now();
        clock.tick(1050);
        pidusageCalls[0].cb(null, { cpu: 50 });
        assert.strictEqual(plugin._timeoutDelta, 50);
        assert.strictEqual(plugin._timeoutStart, Date.now());
    });

    it('does not touch timeoutDelta when stat is invalid', function () {
        makePlugin();
        plugin._timeoutDelta = 7;
        var start = plugin._timeoutStart;
        clock.tick(500);
        pidusageCalls[0].cb(null, {});
        assert.strictEqual(plugin._timeoutDelta, 7);
        assert.strictEqual(plugin._timeoutStart, start);
    });

    it('stores the scheduled timeout handle on the plugin', function () {
        makePlugin();
        assert.strictEqual(plugin._timeout === undefined, true === false);
        pidusageCalls[0].cb(null, { cpu: 10 });
        assert.ok(plugin._timeout !== undefined && plugin._timeout !== null);
    });
});
