var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

var CANDIDATE_EVENTS = [
    'clientError',
    'close',
    'connection',
    'error',
    'listening',
    'secureConnection',
    'checkContinue',
    'checkExpectation',
    'connect',
    'upgrade',
    'timeout'
];

// Find which events are proxied from the underlying http server through
// proxyEventWhenListenerAdded, by observing whether adding a listener on the
// restify server adds a listener on the underlying server.
function findProxiedEvents() {
    var found = [];
    CANDIDATE_EVENTS.forEach(function each(eventName) {
        var server = restify.createServer();
        var before = server.server.listeners(eventName).length;
        server.on(eventName, function noop() {});
        var after = server.server.listeners(eventName).length;
        if (after > before) {
            found.push(eventName);
        }
    });
    return found;
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    var proxied = findProxiedEvents();

    it('proxies at least one event from the underlying server', function() {
        assert.ok(proxied.length > 0);
    });

    it('does not attach a proxy listener before a listener is added', function() {
        proxied.forEach(function each(eventName) {
            var server = restify.createServer();
            var base = server.server.listeners(eventName).length;
            // nothing added yet on wrapper
            assert.strictEqual(server.server.listeners(eventName).length, base);
            server.on(eventName, function noop() {});
            assert.strictEqual(
                server.server.listeners(eventName).length,
                base + 1
            );
        });
    });

    it('re-emits the wrapped event on the wrapper with the same args', function() {
        proxied.forEach(function each(eventName) {
            var server = restify.createServer();
            var spy = sinon.spy();
            server.on(eventName, spy);
            var arg1 = { a: 1 };
            var arg2 = 'two';
            server.server.emit(eventName, arg1, arg2);
            assert.strictEqual(spy.callCount, 1, eventName);
            assert.strictEqual(spy.firstCall.args[0], arg1);
            assert.strictEqual(spy.firstCall.args[1], arg2);
        });
    });

    it('only proxies once even with multiple listeners', function() {
        proxied.forEach(function each(eventName) {
            var server = restify.createServer();
            var base = server.server.listeners(eventName).length;
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            server.on(eventName, spy1);
            server.on(eventName, spy2);
            server.once(eventName, function noop() {});
            assert.strictEqual(
                server.server.listeners(eventName).length,
                base + 1
            );
            server.server.emit(eventName, 'x');
            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 1);
        });
    });

    it('does not proxy an event for unrelated listeners', function() {
        var server = restify.createServer();
        var name = 'someCustomUnrelatedEvent';
        var before = server.server.listeners(name).length;
        server.on(name, function noop() {});
        assert.strictEqual(server.server.listeners(name).length, before);
    });

    it('does not forward events to wrapper listeners of other events', function() {
        if (proxied.length === 0) {
            return;
        }
        var eventName = proxied[0];
        var server = restify.createServer();
        var spy = sinon.spy();
        server.on(eventName, function noop() {});
        server.on('someCustomUnrelatedEvent', spy);
        server.server.emit(eventName, 'x');
        assert.strictEqual(spy.callCount, 0);
    });

    it('proxies independently for each server instance', function() {
        if (proxied.length === 0) {
            return;
        }
        var eventName = proxied[0];
        var s1 = restify.createServer();
        var s2 = restify.createServer();
        var spy1 = sinon.spy();
        var spy2 = sinon.spy();
        s1.on(eventName, spy1);
        s2.on(eventName, spy2);
        s1.server.emit(eventName, 'x');
        assert.strictEqual(spy1.callCount, 1);
        assert.strictEqual(spy2.callCount, 0);
        s2.server.emit(eventName, 'y');
        assert.strictEqual(spy1.callCount, 1);
        assert.strictEqual(spy2.callCount, 1);
    });
});
