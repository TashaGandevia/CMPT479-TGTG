var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events that restify might proxy from the underlying http server
var CANDIDATE_EVENTS = [
    'close',
    'connection',
    'secureConnection',
    'clientError',
    'connect',
    'upgrade',
    'checkContinue',
    'checkExpectation',
    'listening',
    'timeout',
    'request',
    'error',
    'tlsClientError',
    'keylog',
    'newSession',
    'resumeSession',
    'OCSPRequest',
    'drop'
];

function noop() {}

function discoverProxiedEvents() {
    var found = [];
    CANDIDATE_EVENTS.forEach(function each(eventName) {
        var server = restify.createServer({ name: 'discover' });
        var before = server.server.listeners(eventName).length;
        server.on(eventName, noop);
        var after = server.server.listeners(eventName).length;
        if (after === before + 1) {
            found.push(eventName);
        }
    });
    return found;
}

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    var proxied = discoverProxiedEvents();

    it('proxies at least one underlying server event', function() {
        assert.ok(
            proxied.length > 0,
            'expected at least one proxied event, found none'
        );
    });

    it('does not attach a proxy for unrelated events', function() {
        var server = restify.createServer({ name: 'unrelated' });
        var eventName = 'someCustomEventNotProxied';
        var before = server.server.listeners(eventName).length;
        server.on(eventName, noop);
        assert.strictEqual(server.server.listeners(eventName).length, before);
    });

    proxied.forEach(function(eventName) {
        describe('event "' + eventName + '"', function() {
            it('does not attach to the wrapped emitter until a listener is added', function() {
                var server = restify.createServer({ name: 'lazy' });
                var before = server.server.listeners(eventName).length;
                // creating and inspecting should not have changed anything
                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    before
                );
                server.on(eventName, noop);
                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    before + 1
                );
            });

            it('attaches only one proxy even with multiple listeners', function() {
                var server = restify.createServer({ name: 'once' });
                var before = server.server.listeners(eventName).length;
                server.on(eventName, noop);
                server.on(eventName, function second() {});
                server.once(eventName, function third() {});
                assert.strictEqual(
                    server.server.listeners(eventName).length,
                    before + 1
                );
            });

            it('forwards emitted events to all wrapper listeners with args', function() {
                var server = restify.createServer({ name: 'forward' });
                var underlying = server.server;
                var beforeFns = underlying.listeners(eventName).slice();

                var spy1 = sinon.spy();
                var spy2 = sinon.spy();
                server.on(eventName, spy1);
                server.on(eventName, spy2);

                var proxyFns = underlying
                    .listeners(eventName)
                    .filter(function f(fn) {
                        return beforeFns.indexOf(fn) === -1;
                    });
                assert.strictEqual(proxyFns.length, 1);

                var argA = { a: 1 };
                var argB = 'b';
                proxyFns[0](argA, argB);

                assert.ok(spy1.calledOnce);
                assert.ok(spy2.calledOnce);
                assert.strictEqual(spy1.firstCall.args[0], argA);
                assert.strictEqual(spy1.firstCall.args[1], argB);
                assert.strictEqual(spy2.firstCall.args[0], argA);
                assert.strictEqual(spy2.firstCall.args[1], argB);
            });

            it('emits on the wrapper (this is the restify server)', function() {
                var server = restify.createServer({ name: 'ctx' });
                var underlying = server.server;
                var beforeFns = underlying.listeners(eventName).slice();
                var emitSpy = sinon.spy(server, 'emit');

                server.on(eventName, noop);
                var proxyFn = underlying
                    .listeners(eventName)
                    .filter(function f(fn) {
                        return beforeFns.indexOf(fn) === -1;
                    })[0];

                proxyFn('x');
                assert.ok(emitSpy.calledWith(eventName, 'x'));
            });

            it('keeps servers independent from each other', function() {
                var s1 = restify.createServer({ name: 's1' });
                var s2 = restify.createServer({ name: 's2' });
                var before2 = s2.server.listeners(eventName).length;
                s1.on(eventName, noop);
                assert.strictEqual(
                    s2.server.listeners(eventName).length,
                    before2
                );
            });
        });
    });
});
