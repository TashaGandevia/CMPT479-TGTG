var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    function handler(req, res, next) {
        next();
    }

    function handler2(req, res, next) {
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
            }, TypeError);
        });

        it('throws TypeError when opts is a number', function() {
            assert.throws(function() {
                server.get(123, handler);
            }, /path \(string\) required/);
        });

        it('throws TypeError when opts is a function', function() {
            assert.throws(function() {
                server.post(handler, handler);
            }, TypeError);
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
            }, /handler \(function\) required/);
        });

        it('throws TypeError when no handler is given (RegExp path)', function() {
            assert.throws(function() {
                server.get(/^\/foo/);
            }, /handler \(function\) required/);
        });
    });

    describe('delegation to router.mount', function() {
        var mountStub;

        beforeEach(function() {
            mountStub = sinon.stub(server.router, 'mount').returns({
                name: 'fake-route-name'
            });
        });

        it('returns the name of the mounted route', function() {
            var result = server.get('/foo', handler);
            assert.strictEqual(result, 'fake-route-name');
        });

        it('calls mount once with `this` router', function() {
            server.get('/foo', handler);
            assert.strictEqual(mountStub.callCount, 1);
            assert.strictEqual(mountStub.firstCall.thisValue, server.router);
        });

        it('converts a string path into opts with path and method', function() {
            server.get('/foo', handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.method, 'GET');
        });

        it('converts a RegExp path into opts', function() {
            var re = /^\/foo\/(\d+)/;
            server.get(re, handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, re);
            assert.strictEqual(opts.method, 'GET');
        });

        it('passes through object opts properties', function() {
            server.get({ path: '/foo', name: 'myroute', version: '1.0.0' }, handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.name, 'myroute');
            assert.strictEqual(opts.version, '1.0.0');
            assert.strictEqual(opts.method, 'GET');
        });

        it('does not mutate the caller-supplied opts object', function() {
            var input = { path: '/foo', name: 'abc' };
            server.get(input, handler);
            assert.deepStrictEqual(input, { path: '/foo', name: 'abc' });
            assert.notStrictEqual(mountStub.firstCall.args[0], input);
        });

        it('falls back to opts.url when opts.path is missing', function() {
            server.get({ url: '/from-url' }, handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, '/from-url');
        });

        it('prefers opts.path over opts.url', function() {
            server.get({ path: '/p', url: '/u' }, handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, '/p');
        });

        it('overrides a method given in opts with the factory method', function() {
            server.post({ path: '/foo', method: 'GET' }, handler);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.method, 'POST');
        });

        it('passes a chain as second argument to mount', function() {
            server.get('/foo', handler);
            var chain = mountStub.firstCall.args[1];
            assert.ok(chain);
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 1);
            }
        });

        it('accepts multiple handlers', function() {
            server.get('/foo', handler, handler2);
            var chain = mountStub.firstCall.args[1];
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 2);
            }
        });

        it('accepts nested arrays of handlers', function() {
            server.get('/foo', [handler, [handler2]], handler);
            var chain = mountStub.firstCall.args[1];
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 3);
            }
        });

        it('does not call mount when validation fails', function() {
            assert.throws(function() {
                server.get('/foo');
            });
            assert.strictEqual(mountStub.callCount, 0);
        });

        [
            ['get', 'GET'],
            ['post', 'POST'],
            ['put', 'PUT'],
            ['patch', 'PATCH'],
            ['del', 'DELETE'],
            ['head', 'HEAD'],
            ['opts', 'OPTIONS']
        ].forEach(function(pair) {
            it('server.' + pair[0] + ' mounts with method ' + pair[1], function() {
                var result = server[pair[0]]('/bar', handler);
                assert.strictEqual(result, 'fake-route-name');
                var opts = mountStub.firstCall.args[0];
                assert.strictEqual(opts.method, pair[1]);
                assert.strictEqual(opts.path, '/bar');
            });
        });
    });

    describe('with the real router', function() {
        it('returns a string route name', function() {
            var name = server.get('/real', handler);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('uses the supplied route name', function() {
            var name = server.get({ path: '/named', name: 'myroute' }, handler);
            assert.strictEqual(name, 'myroute');
        });

        it('returns different names for different routes', function() {
            var a = server.get('/a', handler);
            var b = server.post('/a', handler);
            var c = server.get('/c', handler);
            assert.notStrictEqual(a, b);
            assert.notStrictEqual(a, c);
        });
    });
});
