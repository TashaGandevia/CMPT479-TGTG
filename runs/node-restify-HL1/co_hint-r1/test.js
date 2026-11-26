var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events that restify may proxy from the underlying http server to the
// restify Server through proxyEventWhenListenerAdded.
var CANDIDATE_EVENTS = [
    'clientError',
    'connection',
    'secureConnection',
    'tlsClientError',
    'connect',
    'upgrade',
    'checkContinue',
    'checkExpectation',
    'timeout',
    'close',
    'listening'
];

function proxyCallsFor(spy, eventName) {
    return spy.getCalls().filter(function filter(call) {
        return call.args[0] === eventName;
    });
}

// Discover which events are proxied, by observing registration on the
// underlying server when a listener is added on the wrapper.
function findProxiedEvent() {
    for (var i = 0; i < CANDIDATE_EVENTS.length; i++) {
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');
        server.on(CANDIDATE_EVENTS[i], function noop() {});
        var found = proxyCallsFor(spy, CANDIDATE_EVENTS[i]).length > 0;
        spy.restore();
        if (found) {
            return CANDIDATE_EVENTS[i];
        }
    }
    return null;
}

function silentLog() {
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

describe('proxyEventWhenListenerAdded (via createServer)', function () {
    var proxiedEvent;

    before(function () {
        proxiedEvent = findProxiedEvent();
    });

    function requireProxied(ctx) {
        if (!proxiedEvent) {
            ctx.skip();
        }
    }

    it('does not subscribe to the wrapped emitter before a listener is added', function () {
        requireProxied(this);
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');

        assert.strictEqual(proxyCallsFor(spy, proxiedEvent).length, 0);
        spy.restore();
    });

    it('subscribes to the wrapped emitter when a listener is added', function () {
        requireProxied(this);
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');

        server.on(proxiedEvent, function listener() {});

        var calls = proxyCallsFor(spy, proxiedEvent);
        assert.strictEqual(calls.length, 1);
        assert.strictEqual(typeof calls[0].args[1], 'function');
        spy.restore();
    });

    it('re-emits the wrapped event on the wrapper with the same arguments', function () {
        requireProxied(this);
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');
        var listener = sinon.spy();

        server.on(proxiedEvent, listener);

        var handler = proxyCallsFor(spy, proxiedEvent)[0].args[1];
        var a = { a: 1 };
        var b = { b: 2 };
        handler(a, b);

        assert.strictEqual(listener.callCount, 1);
        assert.strictEqual(listener.firstCall.args[0], a);
        assert.strictEqual(listener.firstCall.args[1], b);
        assert.strictEqual(listener.firstCall.thisValue, server);
        spy.restore();
    });

    it('only proxies once even if multiple listeners are added', function () {
        requireProxied(this);
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');
        var l1 = sinon.spy();
        var l2 = sinon.spy();
        var l3 = sinon.spy();

        server.on(proxiedEvent, l1);
        server.on(proxiedEvent, l2);
        server.once(proxiedEvent, l3);

        var calls = proxyCallsFor(spy, proxiedEvent);
        assert.strictEqual(calls.length, 1);

        calls[0].args[1]('x');

        assert.strictEqual(l1.callCount, 1);
        assert.strictEqual(l2.callCount, 1);
        assert.strictEqual(l3.callCount, 1);
        spy.restore();
    });

    it('does not subscribe for unrelated events', function () {
        requireProxied(this);
        var server = restify.createServer({ log: silentLog() });
        var spy = sinon.spy(server.server, 'on');

        server.on('someUnrelatedCustomEvent', function listener() {});

        assert.strictEqual(
            proxyCallsFor(spy, 'someUnrelatedCustomEvent').length,
            0
        );
        assert.strictEqual(proxyCallsFor(spy, proxiedEvent).length, 0);
        spy.restore();
    });

    it('keeps proxy state independent between server instances', function () {
        requireProxied(this);
        var s1 = restify.createServer({ log: silentLog() });
        var s2 = restify.createServer({ log: silentLog() });
        var spy1 = sinon.spy(s1.server, 'on');
        var spy2 = sinon.spy(s2.server, 'on');

        s1.on(proxiedEvent, function listener() {});

        assert.strictEqual(proxyCallsFor(spy1, proxiedEvent).length, 1);
        assert.strictEqual(proxyCallsFor(spy2, proxiedEvent).length, 0);

        s2.on(proxiedEvent, function listener() {});
        assert.strictEqual(proxyCallsFor(spy2, proxiedEvent).length, 1);
        spy1.restore();
        spy2.restore();
    });
});
