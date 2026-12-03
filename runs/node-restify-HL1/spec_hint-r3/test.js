'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var EventEmitter = require('events').EventEmitter;
var sinon = require('sinon');

var restify = require('../lib/index.js');

// The function is not exported, so extract it from the source for direct testing.
function loadProxyFunction() {
    var src = fs.readFileSync(
        path.join(__dirname, '..', 'lib', 'server.js'),
        'utf8'
    );
    var match = src.match(
        /function proxyEventWhenListenerAdded\([\s\S]*?\n\}\n/
    );
    assert.ok(match, 'proxyEventWhenListenerAdded source should be found');
    /* eslint-disable no-new-func */
    return new Function('return ' + match[0])();
}

describe('proxyEventWhenListenerAdded', function() {
    var proxy = loadProxyFunction();
    var wrapper;
    var wrapped;

    beforeEach(function() {
        wrapper = new EventEmitter();
        wrapped = new EventEmitter();
        proxy('foo', wrapper, wrapped);
    });

    it('should not listen on the wrapped emitter before a listener is added', function() {
        assert.strictEqual(wrapped.listenerCount('foo'), 0);
    });

    it('should proxy the event once a listener is added to the wrapper', function() {
        var spy = sinon.spy();
        wrapper.on('foo', spy);
        assert.strictEqual(wrapped.listenerCount('foo'), 1);

        wrapped.emit('foo', 1, 'two');
        assert.strictEqual(spy.callCount, 1);
        assert.deepStrictEqual(spy.firstCall.args, [1, 'two']);
    });

    it('should not proxy when a listener for a different event is added', function() {
        wrapper.on('bar', function() {});
        assert.strictEqual(wrapped.listenerCount('foo'), 0);
        assert.strictEqual(wrapped.listenerCount('bar'), 0);
    });

    it('should proxy only once for multiple listeners', function() {
        var a = sinon.spy();
        var b = sinon.spy();
        wrapper.on('foo', a);
        wrapper.on('foo', b);
        wrapper.once('foo', function() {});
        assert.strictEqual(wrapped.listenerCount('foo'), 1);

        wrapped.emit('foo', 'x');
        assert.strictEqual(a.callCount, 1);
        assert.strictEqual(b.callCount, 1);
    });

    it('should emit on the wrapper with the wrapper as this', function() {
        var ctx;
        wrapper.on('foo', function() {
            ctx = this;
        });
        wrapped.emit('foo');
        assert.strictEqual(ctx, wrapper);
    });

    it('should not forward other events from the wrapped emitter', function() {
        var spy = sinon.spy();
        wrapper.on('foo', function() {});
        wrapper.on('bar', spy);
        wrapped.emit('bar');
        assert.strictEqual(spy.callCount, 0);
    });

    it('should keep independent state per call', function() {
        var w2 = new EventEmitter();
        var d2 = new EventEmitter();
        proxy('foo', w2, d2);
        wrapper.on('foo', function() {});
        assert.strictEqual(wrapped.listenerCount('foo'), 1);
        assert.strictEqual(d2.listenerCount('foo'), 0);
        w2.on('foo', function() {});
        assert.strictEqual(d2.listenerCount('foo'), 1);
    });

    describe('via createServer', function() {
        var events = [
            'close',
            'connection',
            'clientError',
            'checkContinue',
            'checkExpectation',
            'upgrade',
            'connect'
        ];

        events.forEach(function(eventName) {
            it(
                'should proxy "' +
                    eventName +
                    '" at most once, lazily, if proxied by the server',
                function() {
                    var server = restify.createServer({ log: { child: function() { return this; }, trace: function() {}, debug: function() {}, info: function() {}, warn: function() {}, error: function() {}, fatal: function() {} } });
                    var inner = server.server;
                    var before = inner.listenerCount(eventName);

                    server.on(eventName, function() {});
                    var afterFirst = inner.listenerCount(eventName);
                    server.on(eventName, function() {});
                    var afterSecond = inner.listenerCount(eventName);

                    // At most one proxy listener is added, never more.
                    assert.ok(afterFirst - before <= 1);
                    assert.strictEqual(afterSecond, afterFirst);
                }
            );
        });
    });
});
