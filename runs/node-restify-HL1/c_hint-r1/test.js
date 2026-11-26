var assert = require('assert');
var restify = require('../lib/index.js');

// Events that restify might proxy from the underlying http(s) server to the
// restify Server using proxyEventWhenListenerAdded.
var CANDIDATE_EVENTS = [
    'close',
    'connection',
    'secureConnection',
    'clientError',
    'checkContinue',
    'checkExpectation',
    'connect',
    'upgrade',
    'listening',
    'timeout',
    'tlsClientError',
    'newSession',
    'resumeSession',
    'OCSPRequest'
];

function makeServer() {
    return restify.createServer({ name: 'proxy-test' });
}

function isProxied(eventName) {
    var server = makeServer();
    var before = server.server.listeners(eventName).length;

    server.on(eventName, function noop() {});
    return server.server.listeners(eventName).length > before;
}

var proxiedEvents = CANDIDATE_EVENTS.filter(isProxied);

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    it('proxies at least one event from the underlying server', function() {
        assert.ok(
            proxiedEvents.length > 0,
            'expected at least one proxied event'
        );
    });

    proxiedEvents.forEach(function(eventName) {
        describe('event "' + eventName + '"', function() {
            it('does not attach to the wrapped emitter before a listener is added', function() {
                var server = makeServer();
                var baseline = makeServer().server.listeners(eventName).length;

                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    baseline
                );
            });

            it('attaches exactly one listener to the wrapped emitter when a listener is added', function() {
                var server = makeServer();
                var before = server.server.listeners(eventName).length;

                server.on(eventName, function() {});

                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    before + 1
                );
            });

            it('does not attach again when more listeners are added', function() {
                var server = makeServer();
                var before = server.server.listeners(eventName).length;

                server.on(eventName, function() {});
                server.on(eventName, function() {});
                server.once(eventName, function() {});
                server.addListener(eventName, function() {});

                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    before + 1
                );
            });

            it('forwards the event and its arguments to the wrapper listeners', function() {
                var server = makeServer();
                var calls = [];
                var secondCalls = [];

                server.on(eventName, function() {
                    calls.push(Array.prototype.slice.call(arguments));
                });
                server.on(eventName, function() {
                    secondCalls.push(Array.prototype.slice.call(arguments));
                });

                var wrappedListeners = server.server.listeners(eventName);
                // the proxy listener is the last one added
                var proxy = wrappedListeners[wrappedListeners.length - 1];
                var argA = { a: 1 };
                var argB = 'b';

                proxy(argA, argB);

                assert.strictEqual(calls.length, 1);
                assert.strictEqual(calls[0][0], argA);
                assert.strictEqual(calls[0][1], argB);
                assert.strictEqual(secondCalls.length, 1);
                assert.strictEqual(secondCalls[0][0], argA);
            });

            it('emits on the wrapper (this) with the same event name', function() {
                var server = makeServer();
                var emitted = 0;

                server.on(eventName, function() {
                    emitted++;
                });

                var wrappedListeners = server.server.listeners(eventName);
                var proxy = wrappedListeners[wrappedListeners.length - 1];

                proxy();
                proxy();

                assert.strictEqual(emitted, 2);
            });

            it('does not share proxy state between server instances', function() {
                var s1 = makeServer();
                var s2 = makeServer();
                var before1 = s1.server.listeners(eventName).length;
                var before2 = s2.server.listeners(eventName).length;

                s1.on(eventName, function() {});

                assert.strictEqual(
                    s1.server.listeners(eventName).length,
                    before1 + 1
                );
                assert.strictEqual(
                    s2.server.listeners(eventName).length,
                    before2
                );

                s2.on(eventName, function() {});
                assert.strictEqual(
                    s2.server.listeners(eventName).length,
                    before2 + 1
                );
            });
        });
    });

    it('does not proxy when a listener for an unrelated event is added', function() {
        var server = makeServer();
        var counts = {};

        proxiedEvents.forEach(function(e) {
            counts[e] = server.server.listeners(e).length;
        });

        server.on('some-unrelated-custom-event', function() {});

        proxiedEvents.forEach(function(e) {
            assert.strictEqual(server.server.listeners(e).length, counts[e]);
        });
    });
});
