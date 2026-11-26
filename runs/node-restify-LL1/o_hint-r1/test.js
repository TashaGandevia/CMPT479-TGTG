var assert = require('assert');
var sinon = require('sinon');

describe('cpuUsageThrottle updateReject', function () {
    var pidusagePath = require.resolve('pidusage');
    var pluginPath = require.resolve('../lib/plugins/cpuUsageThrottle.js');
    var originalPidusageEntry;
    var originalPluginEntry;
    var clock;
    var calls;
    var plugin;
    var cpuUsageThrottle;

    var INTERVAL = 500;

    function fakePidusage(pid, cb) {
        calls.push({ pid: pid, cb: cb });
    }

    function create(opts) {
        plugin = cpuUsageThrottle(
            Object.assign({ limit: 0.5, max: 1, interval: INTERVAL }, opts)
        );
        return plugin;
    }

    beforeEach(function () {
        calls = [];
        clock = sinon.useFakeTimers();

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
    });

    afterEach(function () {
        if (plugin) {
            if (typeof plugin.close === 'function') {
                plugin.close();
            } else {
                clearTimeout(plugin._timeout);
            }
        }
        plugin = null;
        clock.restore();

        if (originalPidusageEntry) {
            require.cache[pidusagePath] = originalPidusageEntry;
        } else {
            delete require.cache[pidusagePath];
        }
        delete require.cache[pluginPath];
        if (originalPluginEntry) {
            require.cache[pluginPath] = originalPluginEntry;
        }
    });

    it('requests stats for the current process on creation', function () {
        create();
        assert.strictEqual(calls.length, 1);
        assert.strictEqual(calls[0].pid, process.pid);
    });

    it('updates _cpu and _reject from a valid stat', function () {
        create();
        clock.tick(1000);
        calls[0].cb(null, { cpu: 80 });

        assert.ok(plugin._cpu > 0, '_cpu should be positive');
        assert.ok(plugin._cpu <= 0.8, '_cpu should not exceed the input');
        assert.strictEqual(plugin._cpu, plugin._ewma.value());
        var expected = (plugin._cpu - plugin._limit) /
            (plugin._max - plugin._limit);
        assert.strictEqual(plugin._reject, expected);
    });

    it('produces a negative _reject when cpu is below the limit', function () {
        create({ limit: 0.9, max: 1 });
        clock.tick(1000);
        calls[0].cb(null, { cpu: 10 });

        assert.ok(plugin._cpu > 0);
        assert.ok(plugin._reject < 0);
    });

    it('requeues itself after a successful stat', function () {
        create();
        calls[0].cb(null, { cpu: 10 });
        assert.strictEqual(calls.length, 1);

        clock.tick(INTERVAL);
        assert.strictEqual(calls.length, 2);
        assert.strictEqual(calls[1].pid, process.pid);
    });

    it('requeues itself when pidusage errors', function () {
        create();
        calls[0].cb(new Error('boom'), undefined);
        assert.strictEqual(calls.length, 1);

        clock.tick(INTERVAL);
        assert.strictEqual(calls.length, 2);
    });

    [
        ['undefined stat', undefined],
        ['null stat', null],
        ['stat without cpu', {}],
        ['string cpu', { cpu: '50' }],
        ['NaN cpu', { cpu: NaN }]
    ].forEach(function (c) {
        it('does not change state for ' + c[0], function () {
            create();
            clock.tick(1000);
            var startBefore = plugin._timeoutStart;
            calls[0].cb(null, c[1]);

            assert.strictEqual(plugin._cpu, 0);
            assert.strictEqual(plugin._reject, 0);
            assert.strictEqual(plugin._timeoutDelta, 0);
            assert.strictEqual(plugin._timeoutStart, startBefore);

            // still requeued
            clock.tick(INTERVAL);
            assert.strictEqual(calls.length, 2);
        });
    });

    it('computes _timeoutDelta and updates _timeoutStart', function () {
        create();
        var start = plugin._timeoutStart;
        clock.tick(1000);
        calls[0].cb(null, { cpu: 50 });

        assert.strictEqual(plugin._timeoutDelta, 1000 - start - INTERVAL);
        assert.strictEqual(plugin._timeoutStart, start + 1000);

        var secondStart = plugin._timeoutStart;
        clock.tick(INTERVAL); // triggers second pidusage call
        assert.strictEqual(calls.length, 2);
        clock.tick(100);
        calls[1].cb(null, { cpu: 50 });

        assert.strictEqual(plugin._timeoutDelta, 100);
        assert.strictEqual(plugin._timeoutStart, secondStart + INTERVAL + 100);
    });

    it('stores the requeue timer in _timeout', function () {
        create();
        assert.strictEqual(plugin._timeout, undefined);
        calls[0].cb(null, { cpu: 50 });
        assert.ok(plugin._timeout !== undefined);
    });
});
