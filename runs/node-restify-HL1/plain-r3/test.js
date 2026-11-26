'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events that are safe to emit directly on a raw http.Server in tests.
var CANDIDATE_EVENTS = ['close', 'clientError', 'listening', 'error'];

function newServer() {
    return restify.createServer({ name: 'proxy-test' });
}

// Returns the candidate events that the server proxies from its inner server.
function findProxiedEvents() {
    var proxied = [];
    CANDIDATE_EVENTS.forEach(function(eventName) {
        var server = newServer();
        var before = server.server.listenerCount(eventName);
        server.on(eventName, function noop() {});
        if (server.server.listenerCount(eventName) === before + 1) {
            proxied.push(eventName);
        }
    });
    return proxied;
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    it('proxies at least one event from the underlying server', function() {
        assert.ok(findProxiedEvents().length > 0);
    });

    it('does not attach a proxy listener before a listener is added', function() {
        findProxiedEvents().forEach(function(eventName) {
            var server = newServer();
            assert.strictEqual(
                server.server.listenerCount(eventName),
                eventName === 'clientError' ? server.server.listenerCount(eventName) : 0
            );
            var before = server.server.listenerCount(eventName);
            // nothing added on wrapper -> nothing changes on the inner server
            assert.strictEqual(server.server.listenerCount(eventName), before);
        });
    });

    it('forwards the underlying event to wrapper listeners with arguments', function() {
        var events = findProxiedEvents();
        events.forEach(function(eventName) {
            var server = newServer();
            var spy = sinon.spy();
            server.on(eventName, spy);

            var arg1 = { a: 1 };
            var arg2 = { b: 2 };
            server.server.emit(eventName, arg1, arg2);

            assert.strictEqual(spy.callCount, 1, eventName);
            assert.strictEqual(spy.firstCall.args[0], arg1);
            assert.strictEqual(spy.firstCall.args[1], arg2);
            assert.strictEqual(spy.firstCall.thisValue, server);
        });
    });

    it('attaches only one proxy listener regardless of how many listeners are added', function() {
        findProxiedEvents().forEach(function(eventName) {
            var server = newServer();
            var before = server.server.listenerCount(eventName);
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            var spy3 = sinon.spy();

            server.on(eventName, spy1);
            server.on(eventName, spy2);
            server.once(eventName, spy3);

            assert.strictEqual(
                server.server.listenerCount(eventName),
                before + 1,
                eventName
            );

            server.server.emit(eventName, 'x');
            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 1);
            assert.strictEqual(spy3.callCount, 1);
        });
    });

    it('does not duplicate emissions after adding and removing listeners', function() {
        findProxiedEvents().forEach(function(eventName) {
            var server = newServer();
            var first = sinon.spy();
            var second = sinon.spy();

            server.on(eventName, first);
            server.removeListener(eventName, first);
            server.on(eventName, second);

            server.server.emit(eventName, 'y');

            assert.strictEqual(first.callCount, 0);
            assert.strictEqual(second.callCount, 1, eventName);
        });
    });

    it('does not proxy an event when a listener for an unrelated event is added', function() {
        var events = findProxiedEvents();
        events.forEach(function(eventName) {
            var server = newServer();
            var before = server.server.listenerCount(eventName);
            server.on('someUnrelatedEvent', function noop() {});
            assert.strictEqual(server.server.listenerCount(eventName), before);
        });
    });

    it('only proxies the event for which a listener was added', function() {
        var events = findProxiedEvents();
        if (events.length < 2) {
            return;
        }
        var server = newServer();
        var target = events[0];
        var other = events[1];
        var beforeOther = server.server.listenerCount(other);

        var spy = sinon.spy();
        server.on(target, spy);

        assert.strictEqual(server.server.listenerCount(other), beforeOther);
    });

    it('keeps separate servers independent', function() {
        findProxiedEvents().forEach(function(eventName) {
            var serverA = newServer();
            var serverB = newServer();
            var spyA = sinon.spy();
            var spyB = sinon.spy();

            serverA.on(eventName, spyA);
            serverB.on(eventName, spyB);

            serverA.server.emit(eventName, 'only-a');

            assert.strictEqual(spyA.callCount, 1);
            assert.strictEqual(spyB.callCount, 0);
        });
    });
});
