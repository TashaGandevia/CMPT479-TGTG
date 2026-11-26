'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

// Events on the underlying http server that are safe to emit with arbitrary
// arguments. Some of them are proxied by restify through
// proxyEventWhenListenerAdded.
var CANDIDATE_EVENTS = [
    'close',
    'listening',
    'error',
    'clientError',
    'connect',
    'timeout',
    'dropRequest'
];

function makeServer() {
    return restify.createServer({ log: { child: function () { return this; }, trace: function () {}, debug: function () {}, info: function () {}, warn: function () {}, error: function () {}, fatal: function () {} } });
}

function countOn(emitter, name) {
    return emitter.listeners(name).length;
}

// Returns the list of events which get proxied from the underlying server
function findProxiedEvents() {
    var proxied = [];
    CANDIDATE_EVENTS.forEach(function (name) {
        var server = makeServer();
        var before = countOn(server.server, name);
        server.on(name, function () {});
        if (countOn(server.server, name) > before) {
            proxied.push(name);
        }
    });
    return proxied;
}

describe('proxyEventWhenListenerAdded (via createServer)', function () {
    it('proxies at least one event from the underlying server', function () {
        assert.ok(
            findProxiedEvents().length > 0,
            'expected at least one proxied event'
        );
    });

    it('does not attach to the wrapped emitter before a listener is added', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var before = countOn(server.server, name);
            // nothing has been added on the restify server for this event
            assert.strictEqual(countOn(server.server, name), before);
            assert.strictEqual(countOn(server, name), 0);
        });
    });

    it('attaches to the wrapped emitter when a listener is added', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var before = countOn(server.server, name);
            server.on(name, function () {});
            assert.strictEqual(countOn(server.server, name), before + 1);
        });
    });

    it('only proxies once even if multiple listeners are added', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var before = countOn(server.server, name);
            server.on(name, function () {});
            server.on(name, function () {});
            server.once(name, function () {});
            server.addListener(name, function () {});
            assert.strictEqual(countOn(server.server, name), before + 1);
        });
    });

    it('re-emits events from the wrapped emitter on the wrapper', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var spy = sinon.spy();
            server.on(name, spy);
            server.server.emit(name, 'a', 2);
            assert.strictEqual(spy.callCount, 1);
            assert.deepStrictEqual(spy.firstCall.args, ['a', 2]);
        });
    });

    it('calls each wrapper listener exactly once per emitted event', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            server.on(name, spy1);
            server.on(name, spy2);
            server.server.emit(name, 'x');
            server.server.emit(name, 'y');
            assert.strictEqual(spy1.callCount, 2);
            assert.strictEqual(spy2.callCount, 2);
            assert.deepStrictEqual(spy1.secondCall.args, ['y']);
        });
    });

    it('emits with the wrapper as `this`', function () {
        findProxiedEvents().forEach(function (name) {
            var server = makeServer();
            var ctx;
            server.on(name, function () {
                ctx = this;
            });
            server.server.emit(name, 1);
            assert.strictEqual(ctx, server);
        });
    });

    it('does not proxy events for unrelated listeners', function () {
        var server = makeServer();
        var before = countOn(server.server, 'someCustomEvent');
        server.on('someCustomEvent', function () {});
        assert.strictEqual(countOn(server.server, 'someCustomEvent'), before);
    });

    it('does not proxy an event when a listener for a different event is added', function () {
        var proxied = findProxiedEvents();
        proxied.forEach(function (name) {
            var server = makeServer();
            var before = countOn(server.server, name);
            server.on('someCustomEvent', function () {});
            assert.strictEqual(countOn(server.server, name), before);
        });
    });

    it('keeps proxying state independent between servers', function () {
        findProxiedEvents().forEach(function (name) {
            var s1 = makeServer();
            var s2 = makeServer();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            s1.on(name, spy1);
            s2.on(name, spy2);
            s1.server.emit(name, 'one');
            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 0);
            s2.server.emit(name, 'two');
            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 1);
        });
    });
});
