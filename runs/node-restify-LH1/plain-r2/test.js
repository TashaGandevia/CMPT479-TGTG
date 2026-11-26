'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    function handler(req, res, next) {
        next();
    }

    beforeEach(function() {
        server = restify.createServer({ name: 'test-server' });
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('argument validation', function() {
        it('throws TypeError when opts is undefined', function() {
            assert.throws(function() {
                server.get();
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a number', function() {
            assert.throws(function() {
                server.get(123, handler);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a function', function() {
            assert.throws(function() {
                server.post(handler, handler);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when no handler is given (string path)', function() {
            assert.throws(function() {
                server.get('/foo');
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when no handler is given (object opts)', function() {
            assert.throws(function() {
                server.put({ path: '/foo' });
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when no handler is given (RegExp path)', function() {
            assert.throws(function() {
                server.get(/^\/foo/);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('does not call router.mount when validation fails', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });

            assert.throws(function() {
                server.get('/foo');
            });
            assert.throws(function() {
                server.get(42, handler);
            });
            assert.strictEqual(stub.callCount, 0);
        });

        it('throws when a handler is not a function', function() {
            assert.throws(function() {
                server.get('/foo', 'not a function');
            });
        });
    });

    describe('mounting', function() {
        it('converts string path to opts and sets method', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get('/foo', handler);

            assert.strictEqual(stub.callCount, 1);
            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.method, 'GET');
        });

        it('passes RegExp path through as path', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });
            var re = /^\/foo\/(\d+)/;

            server.get(re, handler);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, re);
            assert.strictEqual(opts.method, 'GET');
        });

        it('uses opts.url as path when path is missing', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get({ url: '/from-url' }, handler);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/from-url');
        });

        it('prefers opts.path over opts.url', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get({ path: '/from-path', url: '/from-url' }, handler);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/from-path');
        });

        it('does not mutate the caller-supplied opts object', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });
            var original = { url: '/orig', name: 'orig' };

            server.get(original, handler);

            assert.deepStrictEqual(original, { url: '/orig', name: 'orig' });
            assert.notStrictEqual(stub.firstCall.args[0], original);
            assert.strictEqual(stub.firstCall.args[0].name, 'orig');
        });

        it('overrides any method present in opts with the factory method', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.post({ path: '/foo', method: 'GET' }, handler);

            assert.strictEqual(stub.firstCall.args[0].method, 'POST');
        });

        it('preserves additional opts properties', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get({ path: '/foo', name: 'custom', version: '1.0.0' }, handler);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.name, 'custom');
            assert.strictEqual(opts.version, '1.0.0');
        });

        it('returns the route name from router.mount', function() {
            sinon.stub(server.router, 'mount').returns({ name: 'the-name' });

            var result = server.get('/foo', handler);

            assert.strictEqual(result, 'the-name');
        });

        it('passes a chain to router.mount as second argument', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get('/foo', handler);

            var chain = stub.firstCall.args[1];
            assert.ok(chain);
            assert.strictEqual(typeof chain, 'object');
        });

        it('accepts multiple handlers as varargs', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get('/foo', handler, handler, handler);

            assert.strictEqual(stub.firstCall.args[1].count(), 3);
        });

        it('accepts nested arrays of handlers', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get('/foo', [handler, handler], handler);

            assert.strictEqual(stub.firstCall.args[1].count(), 3);
        });

        it('accepts a mix of arrays and functions', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'r' });

            server.get('/foo', handler, [handler, [handler]], handler);

            assert.strictEqual(stub.firstCall.args[1].count(), 4);
        });

        it('binds router via `this` (uses the server instance router)', function() {
            var other = restify.createServer({ name: 'other' });
            var stubA = sinon.stub(server.router, 'mount').returns({ name: 'a' });
            var stubB = sinon.stub(other.router, 'mount').returns({ name: 'b' });

            assert.strictEqual(server.get('/foo', handler), 'a');
            assert.strictEqual(other.get('/foo', handler), 'b');
            assert.strictEqual(stubA.callCount, 1);
            assert.strictEqual(stubB.callCount, 1);
        });
    });

    describe('HTTP methods', function() {
        var cases = [
            ['get', 'GET'],
            ['head', 'HEAD'],
            ['post', 'POST'],
            ['put', 'PUT'],
            ['patch', 'PATCH'],
            ['del', 'DELETE'],
            ['opts', 'OPTIONS']
        ];

        cases.forEach(function(c) {
            it('server.' + c[0] + ' mounts with method ' + c[1], function() {
                var stub = sinon
                    .stub(server.router, 'mount')
                    .returns({ name: 'r' });

                server[c[0]]('/foo', handler);

                assert.strictEqual(stub.firstCall.args[0].method, c[1]);
            });
        });
    });

    describe('with the real router', function() {
        it('returns the explicit route name', function() {
            var name = server.get({ path: '/foo', name: 'myroute' }, handler);

            assert.strictEqual(name, 'myroute');
        });

        it('returns a non-empty string name for a string path', function() {
            var name = server.get('/real/path', handler);

            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a non-empty string name for a RegExp path', function() {
            var name = server.get(/^\/regex\/\d+$/, handler);

            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a name for a route registered via url', function() {
            var name = server.post({ url: '/via-url' }, handler);

            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('registers different names for different methods on same path', function() {
            var a = server.get('/same', handler);
            var b = server.post('/same', handler);

            assert.notStrictEqual(a, b);
        });
    });
});
