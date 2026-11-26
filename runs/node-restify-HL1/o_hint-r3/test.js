'use strict';

var assert = require('assert');
var restify = require('../lib/index.js');

// Events that the Server might proxy from the underlying http server.
var CANDIDATE_EVENTS = [
    'close',
    'listening',
    'error',
    'clientError',
    'connection',
    'secureConnection',
    'connect',
    'upgrade'
];

// Events that are safe to emit on an underlying http server in tests.
var SAFE_TO_EMIT = ['close', 'listening', 'error'];

function noop() {}

function createServer() {
    return restify.createServer({ name: 'proxy-test' });
}

// Discover which events are proxied lazily by adding a listener on the
// wrapper and observing whether the wrapped emitter gains a listener.
function findProxiedEvents() {
    var proxied = [];

    CANDIDATE_EVENTS.forEach(function each(eventName) {
        var server = createServer();
        var before = server.server.listenerCount(eventName);

        server.on(eventName, noop);

        var after = server.server.listenerCount(eventName);

        if (after > before) {
            proxied.push(eventName);
        }
    });
    return proxied;
}

describe('proxyEventWhenListenerAdded (via createServer)', function () {
    var proxied = findProxiedEvents();

    it('proxies at least one event from the underlying server', function () {
        assert.ok(
            proxied.length > 0,
            'expected at least one proxied event, got none'
        );
    });

    it('does not add a proxy listener before a listener is added', function () {
        proxied.forEach(function each(eventName) {
            var server = createServer();
            var count = server.server.listenerCount(eventName);
            var fresh = createServer();

            // A fresh server has the same baseline count as another fresh one
            assert.strictEqual(fresh.server.listenerCount(eventName), count);

            // and adding a listener increases it
            server.on(eventName, noop);
            assert.ok(server.server.listenerCount(eventName) > count);
        });
    });

    it('adds the proxy only once for multiple listeners', function () {
        proxied.forEach(function each(eventName) {
            var server = createServer();
            var before = server.server.listenerCount(eventName);

            server.on(eventName, noop);
            var afterFirst = server.server.listenerCount(eventName);

            server.on(eventName, noop);
            server.on(eventName, function other() {});
            server.once(eventName, noop);
            var afterMore = server.server.listenerCount(eventName);

            assert.strictEqual(afterFirst, before + 1);
            assert.strictEqual(afterMore, afterFirst);
        });
    });

    it('does not proxy events that are not configured', function () {
        var server = createServer();
        var eventName = 'some-unrelated-custom-event';
        var before = server.server.listenerCount(eventName);

        server.on(eventName, noop);

        assert.strictEqual(server.server.listenerCount(eventName), before);
    });

    it('does not proxy one event when listening for another', function () {
        if (proxied.length < 2) {
            // nothing to compare against
            return;
        }
        var server = createServer();
        var first = proxied[0];
        var second = proxied[1];
        var beforeSecond = server.server.listenerCount(second);

        server.on(first, noop);

        assert.strictEqual(server.server.listenerCount(second), beforeSecond);
    });

    it('re-emits events from the wrapped server on the wrapper', function () {
        var safe = proxied.filter(function f(e) {
            return SAFE_TO_EMIT.indexOf(e) !== -1;
        });

        if (safe.length === 0) {
            this.skip();
            return;
        }

        safe.forEach(function each(eventName) {
            var server = createServer();
            var calls = [];

            server.on(eventName, function listener() {
                calls.push(Array.prototype.slice.call(arguments));
            });

            var arg = eventName === 'error' ? new Error('boom') : 'payload';

            server.server.emit(eventName, arg, 42);

            assert.strictEqual(calls.length, 1);
            assert.strictEqual(calls[0][0], arg);
            assert.strictEqual(calls[0][1], 42);
        });
    });

    it('calls every wrapper listener exactly once per emitted event', function () {
        var safe = proxied.filter(function f(e) {
            return SAFE_TO_EMIT.indexOf(e) !== -1 && e !== 'error';
        });

        if (safe.length === 0) {
            this.skip();
            return;
        }

        var eventName = safe[0];
        var server = createServer();
        var a = 0;
        var b = 0;

        server.on(eventName, function onA() {
            a++;
        });
        server.on(eventName, function onB() {
            b++;
        });

        server.server.emit(eventName);
        assert.strictEqual(a, 1);
        assert.strictEqual(b, 1);

        server.server.emit(eventName);
        assert.strictEqual(a, 2);
        assert.strictEqual(b, 2);
    });

    it('does not re-emit events before any listener was added', function () {
        var safe = proxied.filter(function f(e) {
            return SAFE_TO_EMIT.indexOf(e) !== -1 && e !== 'error';
        });

        if (safe.length === 0) {
            this.skip();
            return;
        }

        var eventName = safe[0];
        var server = createServer();
        var emitted = 0;
        var originalEmit = server.emit;

        server.emit = function wrappedEmit(name) {
            if (name === eventName) {
                emitted++;
            }
            return originalEmit.apply(this, arguments);
        };

        server.server.emit(eventName);
        assert.strictEqual(emitted, 0);
    });

    it('keeps proxies independent between server instances', function () {
        if (proxied.length === 0) {
            this.skip();
            return;
        }

        var eventName = proxied[0];
        var s1 = createServer();
        var s2 = createServer();
        var before = s2.server.listenerCount(eventName);

        s1.on(eventName, noop);

        assert.strictEqual(s2.server.listenerCount(eventName), before);
    });
});
