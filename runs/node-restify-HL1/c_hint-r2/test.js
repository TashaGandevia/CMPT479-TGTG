'use strict';

var assert = require('assert');
var sinon = require('sinon');

var restify = require('../lib/index.js');

describe('proxyEventWhenListenerAdded (via createServer)', function() {
    var EVENT = 'clientError';
    var server;

    beforeEach(function() {
        server = restify.createServer({ name: 'proxy-test' });
    });

    it('proxies the event from the wrapped server once a listener is added', function() {
        var spy = sinon.spy();
        var err = new Error('boom');
        var socket = { destroy: sinon.spy(), writable: false };

        server.on(EVENT, spy);
        server.server.emit(EVENT, err, socket);

        assert.strictEqual(spy.callCount, 1);
        assert.strictEqual(spy.firstCall.args[0], err);
        assert.strictEqual(spy.firstCall.args[1], socket);
    });

    it('does not proxy the event before a listener is added', function() {
        var socket = { destroy: sinon.spy(), writable: false };
        var spy = sinon.spy();

        // emitting on the inner server with no wrapper listeners must not
        // reach the wrapper
        server.server.emit(EVENT, new Error('x'), socket);
        server.on(EVENT, spy);

        assert.strictEqual(spy.callCount, 0);
    });

    it('only proxies the event once when several listeners are added', function() {
        var spy1 = sinon.spy();
        var spy2 = sinon.spy();
        var emitSpy = sinon.spy(server, 'emit');
        var socket = { destroy: sinon.spy(), writable: false };

        server.on(EVENT, spy1);
        server.on(EVENT, spy2);
        server.server.emit(EVENT, new Error('x'), socket);

        var proxiedCalls = emitSpy.args.filter(function(args) {
            return args[0] === EVENT;
        });

        assert.strictEqual(proxiedCalls.length, 1);
        assert.strictEqual(spy1.callCount, 1);
        assert.strictEqual(spy2.callCount, 1);
    });

    it('does not proxy the event when a listener for another event is added', function() {
        var spy = sinon.spy();
        var emitSpy = sinon.spy(server, 'emit');
        var socket = { destroy: sinon.spy(), writable: false };

        server.on('someOtherEvent', spy);
        server.server.emit(EVENT, new Error('x'), socket);

        var proxiedCalls = emitSpy.args.filter(function(args) {
            return args[0] === EVENT;
        });

        assert.strictEqual(proxiedCalls.length, 0);
        assert.strictEqual(spy.callCount, 0);
    });

    it('emits on the wrapper with the wrapper as `this`', function() {
        var ctx;
        var socket = { destroy: sinon.spy(), writable: false };

        server.on(EVENT, function() {
            ctx = this;
        });
        server.server.emit(EVENT, new Error('x'), socket);

        assert.strictEqual(ctx, server);
    });
});
