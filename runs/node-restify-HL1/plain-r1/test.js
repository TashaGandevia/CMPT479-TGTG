'use strict';

var assert = require('assert');
var sinon = require('sinon');

var restify = require('../lib/index.js');

// Events that restify may proxy from the underlying http(s) server to the
// restify Server through proxyEventWhenListenerAdded.
var CANDIDATE_EVENTS = [
    'clientError',
    'close',
    'listening',
    'checkContinue',
    'checkExpectation',
    'upgrade',
    'connect',
    'timeout',
    'secureConnection'
];

function newServer() {
    return restify.createServer({ name: 'proxy-test' });
}

// Discover which events are lazily proxied (adding a listener to the wrapper
// adds exactly one listener to the wrapped emitter).
function findProxiedEvents() {
    return CANDIDATE_EVENTS.filter(function filter(eventName) {
        var server = newServer();
        var before = server.server.listenerCount(eventName);

        server.on(eventName, function noop() {});
        return server.server.listenerCount(eventName) === before + 1;
    });
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    var proxied = findProxiedEvents();

    it('proxies at least one underlying server event', function() {
        assert.ok(
            proxied.length > 0,
            'expected at least one proxied event, found none'
        );
    });

    it('does not attach to the wrapped emitter until a listener is added', function() {
        proxied.forEach(function each(eventName) {
            var a = newServer();
            var b = newServer();
            var baseline = b.server.listenerCount(eventName);

            // no listener on the wrapper: count should equal a fresh server's
            assert.strictEqual(a.server.listenerCount(eventName), baseline);

            b.on(eventName, function noop() {});
            assert.strictEqual(b.server.listenerCount(eventName), baseline + 1);
        });
    });

    it('only proxies once even when multiple listeners are added', function() {
        proxied.forEach(function each(eventName) {
            var server = newServer();
            var before = server.server.listenerCount(eventName);

            server.on(eventName, function one() {});
            server.on(eventName, function two() {});
            server.once(eventName, function three() {});
            server.addListener(eventName, function four() {});

            assert.strictEqual(
                server.server.listenerCount(eventName),
                before + 1
            );
        });
    });

    it('re-emits the wrapped event on the wrapper with the same arguments', function() {
        proxied.forEach(function each(eventName) {
            var server = newServer();
            var spy = sinon.spy();
            var arg1 = { a: 1 };
            var arg2 = 'two';

            server.on(eventName, spy);
            server.server.emit(eventName, arg1, arg2);

            assert.strictEqual(spy.callCount, 1, eventName);
            assert.strictEqual(spy.firstCall.args[0], arg1);
            assert.strictEqual(spy.firstCall.args[1], arg2);
        });
    });

    it('calls every wrapper listener exactly once per wrapped emission', function() {
        proxied.forEach(function each(eventName) {
            var server = newServer();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();

            server.on(eventName, spy1);
            server.on(eventName, spy2);
            server.server.emit(eventName, 'x');

            assert.strictEqual(spy1.callCount, 1, eventName);
            assert.strictEqual(spy2.callCount, 1, eventName);
        });
    });

    it('does not proxy events other than the one a listener was added for', function() {
        proxied.forEach(function each(eventName) {
            var server = newServer();
            var others = proxied.filter(function f(e) {
                return e !== eventName;
            });
            var before = {};

            others.forEach(function o(e) {
                before[e] = server.server.listenerCount(e);
            });

            server.on(eventName, function noop() {});

            others.forEach(function o(e) {
                assert.strictEqual(server.server.listenerCount(e), before[e]);
            });
        });
    });

    it('does not proxy arbitrary custom events', function() {
        var server = newServer();

        server.on('some-custom-event-xyz', function noop() {});
        assert.strictEqual(
            server.server.listenerCount('some-custom-event-xyz'),
            0
        );
    });

    it('does not affect other server instances', function() {
        proxied.forEach(function each(eventName) {
            var s1 = newServer();
            var s2 = newServer();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();

            s1.on(eventName, spy1);
            s2.on(eventName, spy2);

            s1.server.emit(eventName, 'only-s1');

            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 0);
        });
    });
});
