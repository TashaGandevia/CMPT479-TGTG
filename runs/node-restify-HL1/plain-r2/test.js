var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events which the restify server may proxy from the underlying http(s) server
// via proxyEventWhenListenerAdded. The test discovers which of them are
// actually proxied, so it does not depend on a hard-coded list.
var CANDIDATE_EVENTS = [
    'close',
    'connection',
    'secureConnection',
    'clientError',
    'error',
    'listening',
    'timeout',
    'tlsClientError',
    'connect'
];

function createServer() {
    return restify.createServer({
        name: 'proxy-test',
        log: {
            trace: function noop() {},
            debug: function noop() {},
            info: function noop() {},
            warn: function noop() {},
            error: function noop() {},
            fatal: function noop() {},
            child: function child() {
                return this;
            }
        }
    });
}

// Adds a listener on the restify server and returns the proxy functions that
// were registered on the underlying server as a result.
function addAndDiscoverProxy(server, eventName, listener) {
    var before = server.server.listeners(eventName).slice();
    server.on(eventName, listener);
    var after = server.server.listeners(eventName);
    return after.filter(function isNew(fn) {
        return before.indexOf(fn) === -1;
    });
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    it('does not proxy an event before a listener is added', function() {
        var server = createServer();
        var found = 0;

        CANDIDATE_EVENTS.forEach(function check(eventName) {
            // A fresh server: nothing from the restify server should be
            // registered as a proxy for these events yet. Count must match
            // after adding listeners to unrelated events.
            var before = server.server.listenerCount(eventName);
            server.on('some-unrelated-event', function noop() {});
            assert.strictEqual(server.server.listenerCount(eventName), before);
            found++;
        });
        assert.ok(found > 0);
    });

    it('does not proxy events that are not configured', function() {
        var server = createServer();
        var before = server.server.listenerCount('my-custom-event');

        server.on('my-custom-event', function noop() {});

        assert.strictEqual(
            server.server.listenerCount('my-custom-event'),
            before
        );
        assert.strictEqual(before, 0);
    });

    it('proxies at least one underlying server event on listener add', function() {
        var proxied = [];

        CANDIDATE_EVENTS.forEach(function check(eventName) {
            var server = createServer();
            var proxies = addAndDiscoverProxy(
                server,
                eventName,
                function noop() {}
            );
            if (proxies.length > 0) {
                proxied.push(eventName);
            }
        });

        assert.ok(
            proxied.length > 0,
            'expected at least one event to be proxied'
        );
    });

    it('registers the proxy only once, regardless of listener count', function() {
        var checked = 0;

        CANDIDATE_EVENTS.forEach(function check(eventName) {
            var server = createServer();
            var first = addAndDiscoverProxy(
                server,
                eventName,
                function a() {}
            );
            if (first.length === 0) {
                return;
            }
            assert.strictEqual(first.length, 1);
            checked++;

            var second = addAndDiscoverProxy(
                server,
                eventName,
                function b() {}
            );
            var third = addAndDiscoverProxy(
                server,
                eventName,
                function c() {}
            );
            assert.strictEqual(second.length, 0);
            assert.strictEqual(third.length, 0);
        });

        assert.ok(checked > 0);
    });

    it('re-emits the event on the wrapper with the same arguments', function() {
        var checked = 0;

        CANDIDATE_EVENTS.forEach(function check(eventName) {
            var server = createServer();
            var spyA = sinon.spy();
            var spyB = sinon.spy();
            var proxies = addAndDiscoverProxy(server, eventName, spyA);
            if (proxies.length === 0) {
                return;
            }
            server.on(eventName, spyB);
            checked++;

            var arg1 = { id: 1 };
            var arg2 = 'two';
            proxies[0](arg1, arg2);

            assert.strictEqual(spyA.callCount, 1);
            assert.strictEqual(spyB.callCount, 1);
            assert.strictEqual(spyA.firstCall.args[0], arg1);
            assert.strictEqual(spyA.firstCall.args[1], arg2);
            assert.strictEqual(spyB.firstCall.args[0], arg1);
            assert.strictEqual(spyB.firstCall.args[1], arg2);
        });

        assert.ok(checked > 0);
    });

    it('forwards events emitted on the underlying server to wrapper listeners', function() {
        var server = createServer();
        var checked = 0;

        // 'close' and 'listening' are safe to emit on a non-listening server.
        ['close', 'listening'].forEach(function check(eventName) {
            var spy = sinon.spy();
            var proxies = addAndDiscoverProxy(server, eventName, spy);
            if (proxies.length === 0) {
                return;
            }
            checked++;
            server.server.emit(eventName);
            assert.ok(spy.calledOnce);
        });

        if (checked === 0) {
            // Fall back to invoking proxy directly for whichever event is proxied
            CANDIDATE_EVENTS.some(function check(eventName) {
                var s = createServer();
                var spy = sinon.spy();
                var proxies = addAndDiscoverProxy(s, eventName, spy);
                if (proxies.length === 0) {
                    return false;
                }
                proxies[0]('x');
                assert.ok(spy.calledOnceWithExactly('x'));
                checked++;
                return true;
            });
        }
        assert.ok(checked > 0);
    });

    it('does not call wrapper listeners of other events when proxying', function() {
        var server = createServer();
        var other = sinon.spy();
        server.on('my-custom-event', other);

        CANDIDATE_EVENTS.forEach(function check(eventName) {
            var proxies = addAndDiscoverProxy(
                server,
                eventName,
                function noop() {}
            );
            if (proxies.length > 0) {
                proxies[0]();
            }
        });

        assert.strictEqual(other.callCount, 0);
    });
});
