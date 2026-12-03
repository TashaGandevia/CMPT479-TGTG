var assert = require('assert');
var fs = require('fs');
var path = require('path');
var EventEmitter = require('events').EventEmitter;
var sinon = require('sinon');

// proxyEventWhenListenerAdded is not exported from lib/server.js, and it has
// no outside dependencies, so extract its source and evaluate it in isolation.
function loadFunction() {
    var src = fs.readFileSync(
        path.join(__dirname, '..', 'lib', 'server.js'),
        'utf8'
    );
    var match = src.match(
        /function proxyEventWhenListenerAdded\([\s\S]*?\n\}\n/
    );

    assert.ok(match, 'proxyEventWhenListenerAdded source should be found');
    /* eslint-disable no-new-func */
    return new Function(match[0] + '\nreturn proxyEventWhenListenerAdded;')();
}

describe('proxyEventWhenListenerAdded', function() {
    var proxyEventWhenListenerAdded = loadFunction();
    var wrapper;
    var wrapped;

    beforeEach(function() {
        wrapper = new EventEmitter();
        wrapped = new EventEmitter();
    });

    it('should return undefined', function() {
        var result = proxyEventWhenListenerAdded('foo', wrapper, wrapped);

        assert.strictEqual(result, undefined);
    });

    it('should register a newListener handler on the wrapper only', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);

        assert.strictEqual(wrapper.listenerCount('newListener'), 1);
        assert.strictEqual(wrapped.listenerCount('foo'), 0);
        assert.strictEqual(wrapped.listenerCount('newListener'), 0);
    });

    it('should not subscribe to the wrapped emitter before a listener is added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);

        assert.strictEqual(wrapped.listenerCount('foo'), 0);
        assert.strictEqual(wrapper.listenerCount('foo'), 0);
    });

    it('should subscribe to the wrapped emitter when a listener is added', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);

        wrapper.on('foo', function() {});

        assert.strictEqual(wrapped.listenerCount('foo'), 1);
    });

    it('should forward events with arguments from wrapped to wrapper listeners', function() {
        var spy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', spy);

        wrapped.emit('foo', 1, 'two', { three: 3 });

        assert.strictEqual(spy.callCount, 1);
        assert.deepStrictEqual(spy.firstCall.args, [1, 'two', { three: 3 }]);
    });

    it('should invoke listeners with the wrapper as `this`', function() {
        var ctx;

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', function() {
            ctx = this;
        });

        wrapped.emit('foo');

        assert.strictEqual(ctx, wrapper);
    });

    it('should work when the listener is added with once', function() {
        var spy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.once('foo', spy);

        wrapped.emit('foo', 'a');
        wrapped.emit('foo', 'b');

        assert.strictEqual(spy.callCount, 1);
        assert.deepStrictEqual(spy.firstCall.args, ['a']);
    });

    it('should only subscribe once when multiple listeners are added', function() {
        var spy1 = sinon.spy();
        var spy2 = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', spy1);
        wrapper.on('foo', spy2);
        wrapper.on('foo', function() {});

        assert.strictEqual(wrapped.listenerCount('foo'), 1);

        wrapped.emit('foo');

        // each wrapper listener is called exactly once (no duplicate proxying)
        assert.strictEqual(spy1.callCount, 1);
        assert.strictEqual(spy2.callCount, 1);
    });

    it('should not subscribe again after listeners are removed and re-added', function() {
        var spy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', spy);
        wrapper.removeListener('foo', spy);
        wrapper.on('foo', spy);

        assert.strictEqual(wrapped.listenerCount('foo'), 1);

        wrapped.emit('foo');
        assert.strictEqual(spy.callCount, 1);
    });

    it('should ignore listeners added for other events', function() {
        proxyEventWhenListenerAdded('foo', wrapper, wrapped);

        wrapper.on('bar', function() {});
        wrapper.on('baz', function() {});

        assert.strictEqual(wrapped.listenerCount('foo'), 0);
        assert.strictEqual(wrapped.listenerCount('bar'), 0);
        assert.strictEqual(wrapped.listenerCount('baz'), 0);
    });

    it('should not forward other events emitted by the wrapped emitter', function() {
        var fooSpy = sinon.spy();
        var barSpy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', fooSpy);
        wrapper.on('bar', barSpy);

        wrapped.emit('bar');

        assert.strictEqual(fooSpy.callCount, 0);
        assert.strictEqual(barSpy.callCount, 0);
    });

    it('should not proxy wrapper emissions back to the wrapped emitter', function() {
        var wrappedSpy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        wrapper.on('foo', function() {});
        wrapped.on('foo', wrappedSpy);

        wrapper.emit('foo');

        assert.strictEqual(wrappedSpy.callCount, 0);
    });

    it('should proxy independently for different instances', function() {
        var wrapper2 = new EventEmitter();
        var wrapped2 = new EventEmitter();
        var spy1 = sinon.spy();
        var spy2 = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        proxyEventWhenListenerAdded('foo', wrapper2, wrapped2);

        wrapper.on('foo', spy1);
        assert.strictEqual(wrapped.listenerCount('foo'), 1);
        assert.strictEqual(wrapped2.listenerCount('foo'), 0);

        wrapper2.on('foo', spy2);
        assert.strictEqual(wrapped2.listenerCount('foo'), 1);

        wrapped2.emit('foo');
        assert.strictEqual(spy1.callCount, 0);
        assert.strictEqual(spy2.callCount, 1);
    });

    it('should support proxying multiple different events on the same pair', function() {
        var fooSpy = sinon.spy();
        var barSpy = sinon.spy();

        proxyEventWhenListenerAdded('foo', wrapper, wrapped);
        proxyEventWhenListenerAdded('bar', wrapper, wrapped);

        wrapper.on('foo', fooSpy);
        wrapper.on('bar', barSpy);

        wrapped.emit('foo', 1);
        wrapped.emit('bar', 2);

        assert.deepStrictEqual(fooSpy.firstCall.args, [1]);
        assert.deepStrictEqual(barSpy.firstCall.args, [2]);
        assert.strictEqual(fooSpy.callCount, 1);
        assert.strictEqual(barSpy.callCount, 1);
    });
});
