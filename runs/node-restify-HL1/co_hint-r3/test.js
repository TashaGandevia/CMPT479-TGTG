'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events that the Server might proxy from the underlying http server.
// `proxyEventWhenListenerAdded` is not exported, so we detect which of these
// are proxied by observing the underlying server's listener count.
var CANDIDATE_EVENTS = [
    'connection',
    'secureConnection',
    'close',
    'clientError',
    'checkContinue',
    'checkExpectation',
    'connect',
    'listening',
    'timeout',
    'keepAliveTimeout'
];

function newServer() {
    return restify.createServer({ name: 'proxy-test', log: noopLog() });
}

function noopLog() {
    var noop = function noop() {};
    var log = {
        trace: noop,
        debug: noop,
        info: noop,
        warn: noop,
        error: noop,
        fatal: noop,
        child: function child() {
            return log;
        }
    };
    return log;
}

function count(server, ev) {
    return server.server.listenerCount(ev);
}

function findProxiedEvents() {
    var found = [];
    CANDIDATE_EVENTS.forEach(function check(ev) {
        var s = newServer();
        var before = count(s, ev);
        s.on(ev, function noop() {});
        if (count(s, ev) === before + 1) {
            found.push(ev);
        }
    });
    return found;
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    var proxied = findProxiedEvents();

    it('is wired up for at least one underlying server event', function() {
        assert.ok(
            proxied.length > 0,
            'expected at least one proxied event, none found'
        );
    });

    it('does not attach a proxy listener until a listener is added', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var before = count(s, ev);
            // creating the server alone should not have added proxies
            // beyond what we observe after adding a listener
            s.on(ev, function noop() {});
            assert.strictEqual(count(s, ev), before + 1, ev);
        });
    });

    it('attaches the proxy only once for multiple listeners', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var before = count(s, ev);
            s.on(ev, function a() {});
            s.on(ev, function b() {});
            s.once(ev, function c() {});
            assert.strictEqual(count(s, ev), before + 1, ev);
        });
    });

    it('does not attach again after listeners are removed and re-added', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var before = count(s, ev);
            var fn = function fn() {};
            s.on(ev, fn);
            s.removeListener(ev, fn);
            s.on(ev, fn);
            assert.strictEqual(count(s, ev), before + 1, ev);
        });
    });

    it('does not attach a proxy when an unrelated event listener is added', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var before = count(s, ev);
            s.on('someUnrelatedEvent', function noop() {});
            assert.strictEqual(count(s, ev), before, ev);
        });
    });

    it('proxies only the event whose listener was added', function() {
        if (proxied.length < 2) {
            return;
        }
        var s = newServer();
        var a = proxied[0];
        var b = proxied[1];
        var beforeB = count(s, b);
        s.on(a, function noop() {});
        assert.strictEqual(count(s, b), beforeB);
    });

    it('forwards the event and its arguments to wrapper listeners', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var spy = sinon.spy();
            var before = count(s, ev);
            s.on(ev, spy);
            var listeners = s.server.listeners(ev);
            assert.strictEqual(listeners.length, before + 1);
            // The proxy is the most recently added listener on the
            // underlying server; invoke it directly with arguments.
            var proxy = listeners[listeners.length - 1];
            var arg1 = { a: 1 };
            var arg2 = 'two';
            proxy(arg1, arg2);
            assert.strictEqual(spy.callCount, 1, ev);
            assert.strictEqual(spy.firstCall.args[0], arg1);
            assert.strictEqual(spy.firstCall.args[1], arg2);
        });
    });

    it('invokes every wrapper listener when the proxied event fires', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            s.on(ev, spy1);
            s.on(ev, spy2);
            var listeners = s.server.listeners(ev);
            listeners[listeners.length - 1]('x');
            assert.strictEqual(spy1.callCount, 1, ev);
            assert.strictEqual(spy2.callCount, 1, ev);
        });
    });

    it('emits on the wrapper (restify server) with the event name', function() {
        proxied.forEach(function check(ev) {
            var s = newServer();
            s.on(ev, function noop() {});
            var emitSpy = sinon.spy(s, 'emit');
            var listeners = s.server.listeners(ev);
            listeners[listeners.length - 1]('payload');
            assert.ok(emitSpy.calledWith(ev, 'payload'), ev);
            emitSpy.restore();
        });
    });

    it('keeps proxies independent between server instances', function() {
        proxied.forEach(function check(ev) {
            var s1 = newServer();
            var s2 = newServer();
            var before2 = count(s2, ev);
            s1.on(ev, function noop() {});
            assert.strictEqual(count(s2, ev), before2, ev);
            s2.on(ev, function noop() {});
            assert.strictEqual(count(s2, ev), before2 + 1, ev);
        });
    });
});
