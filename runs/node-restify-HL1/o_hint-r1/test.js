'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var EventEmitter = require('events').EventEmitter;
var sinon = require('sinon');

// proxyEventWhenListenerAdded is not exported from lib/server.js and is self
// contained, so extract its source text and evaluate it in isolation.
function loadFunction() {
    var src = fs.readFileSync(
        path.join(__dirname, '..', 'lib', 'server.js'),
        'utf8'
    );
    var match = src.match(
        /function proxyEventWhenListenerAdded\([\s\S]*?\n\}\n/
    );
    assert.ok(match, 'function source should be found in lib/server.js');
    // eslint-disable-next-line no-new-func
    return new Function(
        'return (' + match[0].replace(/\n$/, '') + ');'
    )();
}

describe('proxyEventWhenListenerAdded', function() {
    var proxyEventWhenListenerAdded;
    var wrapper;
    var wrapped;

    beforeEach(function() {
        proxyEventWhenListenerAdded = loadFunction();
        wrapper = new EventEmitter();
        wrapped = new EventEmitter();
    });

    it('should not subscribe to wrapped emitter before a listener is added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        assert.strictEqual(wrapped.listenerCount('foo'), 0);
    });

    it('should subscribe to wrapped emitter when a listener is added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', function() {});
        assert.strictEqual(wrapped.listenerCount('foo'), 1);
    });

    it('should forward events with arguments to wrapper listeners', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        var spy = sinon.spy();
        wrapper.on('foo', spy);

        wrapped.emit('foo', 1, 'two', { three: 3 });

        assert.strictEqual(spy.callCount, 1);
        assert.deepStrictEqual(spy.firstCall.args, [1, 'two', { three: 3 }]);
    });

    it('should invoke listener with wrapper as this', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        var ctx;
        wrapper.on('foo', function() {
            ctx = this;
        });
        wrapped.emit('foo');
        assert.strictEqual(ctx, wrapper);
    });

    it('should only proxy once when multiple listeners are added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        var a = sinon.spy();
        var b = sinon.spy();
        wrapper.on('foo', a);
        wrapper.on('foo', b);
        wrapper.once('foo', sinon.spy());

        assert.strictEqual(wrapped.listenerCount('foo'), 1);

        wrapped.emit('foo');
        assert.strictEqual(a.callCount, 1);
        assert.strictEqual(b.callCount, 1);
    });

    it('should ignore listeners for other events', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('bar', function() {});
        assert.strictEqual(wrapped.listenerCount('foo'), 0);
        assert.strictEqual(wrapped.listenerCount('bar'), 0);

        var spy = sinon.spy();
        wrapper.on('bar', spy);
        wrapped.emit('bar');
        assert.strictEqual(spy.callCount, 0);
    });

    it('should not proxy other events after the target one is proxied', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', function() {});
        var spy = sinon.spy();
        wrapper.on('bar', spy);
        wrapped.emit('bar');
        assert.strictEqual(spy.callCount, 0);
    });

    it('should not forward events emitted before a listener was added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapped.emit('foo', 'early');
        var spy = sinon.spy();
        wrapper.on('foo', spy);
        assert.strictEqual(spy.callCount, 0);
        wrapped.emit('foo', 'late');
        assert.strictEqual(spy.callCount, 1);
        assert.strictEqual(spy.firstCall.args[0], 'late');
    });

    it('should keep proxying after listeners are removed (single proxy remains)', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        var first = sinon.spy();
        wrapper.on('foo', first);
        wrapper.removeListener('foo', first);

        var second = sinon.spy();
        wrapper.on('foo', second);

        assert.strictEqual(wrapped.listenerCount('foo'), 1);
        wrapped.emit('foo');
        assert.strictEqual(second.callCount, 1);
        assert.strictEqual(first.callCount, 0);
    });

    it('should support independent proxies for different events', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        proxyEventWhenListenerAdded('bar', wrapper, wrapped);
        var foo = sinon.spy();
        var bar = sinon.spy();
        wrapper.on('foo', foo);
        wrapper.on('bar', bar);

        wrapped.emit('foo', 1);
        wrapped.emit('bar', 2);

        assert.strictEqual(foo.callCount, 1);
        assert.strictEqual(bar.callCount, 1);
        assert.strictEqual(foo.firstCall.args[0], 1);
        assert.strictEqual(bar.firstCall.args[0], 2);
    });

    it('should use the wrapped emitter `on` method for subscription', function() {
        var onSpy = sinon.spy(wrapped, 'on');
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', function() {});
        assert.strictEqual(onSpy.callCount, 1);
        assert.strictEqual(onSpy.firstCall.args[0], 'foo');
        assert.strictEqual(typeof onSpy.firstCall.args[1], 'function');
    });
});
