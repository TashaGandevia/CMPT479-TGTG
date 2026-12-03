'use strict';

var assert = require('assert');
var fs = require('fs');
var path = require('path');
var EventEmitter = require('events').EventEmitter;
var sinon = require('sinon');

var restify = require('../lib/index.js');

// Load the un-exported function directly from source for deterministic unit tests
function loadFunction() {
    var file = path.join(__dirname, '..', 'lib', 'server.js');
    var src = fs.readFileSync(file, 'utf8');
    var start = src.indexOf('function proxyEventWhenListenerAdded(');
    assert.ok(start >= 0, 'function source found');
    var end = src.indexOf('\n}\n', start);
    assert.ok(end > start, 'function end found');
    var fnSrc = src.slice(start, end + 2);
    // eslint-disable-next-line no-new-func
    return new Function(fnSrc + '\nreturn proxyEventWhenListenerAdded;')();
}

describe('proxyEventWhenListenerAdded', function() {
    var proxyEventWhenListenerAdded = loadFunction();

    describe('direct behaviour', function() {
        it('does not subscribe to the wrapped emitter before a listener is added', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);

            assert.strictEqual(wrapped.listenerCount('foo'), 0);
        });

        it('subscribes to the wrapped emitter when a listener is added', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', function() {});

            assert.strictEqual(wrapped.listenerCount('foo'), 1);
        });

        it('forwards events and arguments from wrapped to wrapper', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var spy = sinon.spy();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', spy);

            wrapped.emit('foo', 1, 'two', 3);

            assert.strictEqual(spy.callCount, 1);
            assert.deepStrictEqual(spy.firstCall.args, [1, 'two', 3]);
        });

        it('subscribes only once for multiple listeners', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', spy1);
            wrapper.on('foo', spy2);
            wrapper.once('foo', function() {});

            assert.strictEqual(wrapped.listenerCount('foo'), 1);

            wrapped.emit('foo', 'x');
            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 1);
        });

        it('ignores listeners for other events', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('bar', function() {});

            assert.strictEqual(wrapped.listenerCount('foo'), 0);
            assert.strictEqual(wrapped.listenerCount('bar'), 0);
        });

        it('does not forward other events', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var fooSpy = sinon.spy();
            var barSpy = sinon.spy();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', fooSpy);
            wrapper.on('bar', barSpy);

            wrapped.emit('bar');

            assert.strictEqual(fooSpy.callCount, 0);
            assert.strictEqual(barSpy.callCount, 0);
        });

        it('emits with wrapper as `this`', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var ctx;

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', function() {
                ctx = this;
            });
            wrapped.emit('foo');

            assert.strictEqual(ctx, wrapper);
        });

        it('supports independent proxies for different events', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var a = sinon.spy();
            var b = sinon.spy();

            proxyEventWhenListenerAdded('a', wrapper, wrapped);
            proxyEventWhenListenerAdded('b', wrapper, wrapped);
            wrapper.on('a', a);

            assert.strictEqual(wrapped.listenerCount('a'), 1);
            assert.strictEqual(wrapped.listenerCount('b'), 0);

            wrapper.on('b', b);
            wrapped.emit('a');
            wrapped.emit('b');

            assert.strictEqual(a.callCount, 1);
            assert.strictEqual(b.callCount, 1);
        });

        it('keeps forwarding after the first listener is removed (no re-subscribe)', function() {
            var wrapper = new EventEmitter();
            var wrapped = new EventEmitter();
            var first = function() {};
            var second = sinon.spy();

            proxyEventWhenListenerAdded('foo', wrapper, wrapped);
            wrapper.on('foo', first);
            wrapper.removeListener('foo', first);
            wrapper.on('foo', second);

            assert.strictEqual(wrapped.listenerCount('foo'), 1);
            wrapped.emit('foo');
            assert.strictEqual(second.callCount, 1);
        });
    });

    describe('through createServer', function() {
        var candidates = [
            'close',
            'connection',
            'clientError',
            'secureConnection',
            'upgrade',
            'listening',
            'error',
            'checkContinue',
            'checkExpectation',
            'connect',
            'timeout',
            'tlsClientError'
        ];

        function findProxied(server) {
            var proxied = [];
            candidates.forEach(function(name) {
                var before = server.server.listenerCount(name);
                var probe = function() {};
                server.on(name, probe);
                var after = server.server.listenerCount(name);
                server.removeListener(name, probe);
                if (after === before + 1) {
                    proxied.push(name);
                }
            });
            return proxied;
        }

        it('lazily proxies at least one event from the underlying http server', function() {
            var server = restify.createServer({ log: { child: function() { return this; } } });
            var proxied = findProxied(server);
            assert.ok(proxied.length > 0, 'expected at least one proxied event');
        });

        it('forwards proxied events from the underlying server and subscribes only once', function() {
            var server = restify.createServer({ log: { child: function() { return this; } } });
            var candidate = null;

            // find an event that is proxied, on a fresh server
            var probeServer = restify.createServer({ log: { child: function() { return this; } } });
            var proxied = findProxied(probeServer);
            assert.ok(proxied.length > 0);
            candidate = proxied[0];

            var before = server.server.listenerCount(candidate);
            var spy1 = sinon.spy();
            var spy2 = sinon.spy();
            server.on(candidate, spy1);
            server.on(candidate, spy2);

            assert.strictEqual(server.server.listenerCount(candidate), before + 1);

            server.server.emit(candidate, 'arg1', 'arg2');

            assert.strictEqual(spy1.callCount, 1);
            assert.strictEqual(spy2.callCount, 1);
            assert.deepStrictEqual(spy1.firstCall.args, ['arg1', 'arg2']);
        });
    });
});
