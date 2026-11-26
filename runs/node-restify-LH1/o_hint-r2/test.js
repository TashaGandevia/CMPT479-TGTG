'use strict';

var assert = require('assert');
var http = require('http');
var sinon = require('sinon');
var restify = require('../lib/index.js');

function noop(req, res, next) {
    next();
}

describe('serverMethodFactory (via server route methods)', function() {
    var server;
    var sandbox;

    beforeEach(function() {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
        server = restify.createServer({ name: 'test-server' });
    });

    afterEach(function() {
        sandbox.restore();
    });

    describe('argument validation', function() {
        it('throws TypeError when called with no arguments', function() {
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
                server.post(42, noop);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a function', function() {
            assert.throws(function() {
                server.put(noop, noop);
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
                server.get({ path: '/foo' });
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
    });

    describe('delegation to router.mount', function() {
        it('normalizes a string path into opts with method and path', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            var result = server.get('/foo', noop);

            assert.strictEqual(result, 'stubbed');
            assert.strictEqual(stub.callCount, 1);
            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.method, 'GET');
            assert.ok(stub.firstCall.args[1], 'chain is passed');
        });

        it('normalizes a RegExp path', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'r' });
            var re = /^\/bar\/(\d+)/;

            server.get(re, noop);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, re);
            assert.strictEqual(opts.method, 'GET');
        });

        it('uses the correct HTTP method for each route function', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'm' });
            var expected = {
                get: 'GET',
                head: 'HEAD',
                post: 'POST',
                put: 'PUT',
                patch: 'PATCH',
                del: 'DELETE',
                opts: 'OPTIONS'
            };

            Object.keys(expected).forEach(function(fn) {
                stub.resetHistory ? stub.resetHistory() : stub.reset();
                assert.strictEqual(typeof server[fn], 'function', fn);
                server[fn]('/x', noop);
                assert.strictEqual(stub.callCount, 1, fn);
                assert.strictEqual(
                    stub.firstCall.args[0].method,
                    expected[fn],
                    fn
                );
            });
        });

        it('accepts an options object with path and preserves extra props', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'o' });

            server.post({ path: '/items', name: 'createItem', version: '1.0.0' }, noop);

            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/items');
            assert.strictEqual(opts.name, 'createItem');
            assert.strictEqual(opts.version, '1.0.0');
            assert.strictEqual(opts.method, 'POST');
        });

        it('falls back to opts.url when opts.path is missing', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'u' });

            server.get({ url: '/from-url' }, noop);

            assert.strictEqual(stub.firstCall.args[0].path, '/from-url');
        });

        it('prefers opts.path over opts.url', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'p' });

            server.get({ path: '/from-path', url: '/from-url' }, noop);

            assert.strictEqual(stub.firstCall.args[0].path, '/from-path');
        });

        it('does not mutate the caller-supplied options object', function() {
            sandbox.stub(server.router, 'mount').returns({ name: 'n' });
            var input = { url: '/immutable' };

            server.get(input, noop);

            assert.deepStrictEqual(input, { url: '/immutable' });
            assert.strictEqual(input.method, undefined);
            assert.strictEqual(input.path, undefined);
        });

        it('overrides any method supplied in opts with the factory method', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'x' });

            server.get({ path: '/y', method: 'DELETE' }, noop);

            assert.strictEqual(stub.firstCall.args[0].method, 'GET');
        });

        it('returns the name of the route returned by router.mount', function() {
            sandbox.stub(server.router, 'mount').returns({ name: 'my-route' });

            assert.strictEqual(server.get('/z', noop), 'my-route');
        });

        it('accepts multiple handlers, nested arrays, or a mix', function() {
            var stub = sandbox
                .stub(server.router, 'mount')
                .returns({ name: 'c' });

            server.get('/a', noop, noop, noop);
            server.get('/b', [noop, noop, noop]);
            server.get('/c', noop, [noop, [noop]]);

            assert.strictEqual(stub.callCount, 3);
            stub.args.forEach(function(args) {
                var chain = args[1];
                assert.ok(chain);
                if (typeof chain.count === 'function') {
                    assert.strictEqual(chain.count(), 3);
                }
            });
        });
    });

    describe('real router integration', function() {
        it('returns a string route name for a mounted route', function() {
            var name = server.get('/hello', noop);

            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns the explicit name given in opts', function() {
            var name = server.get({ path: '/named', name: 'explicitName' }, noop);

            assert.strictEqual(name, 'explicitName');
        });

        it('returns different names for different routes', function() {
            var a = server.get('/one', noop);
            var b = server.get('/two', noop);
            var c = server.post('/one', noop);

            assert.notStrictEqual(a, b);
            assert.notStrictEqual(a, c);
        });

        it('serves requests through the mounted handlers', function(done) {
            var order = [];
            server.get(
                '/hello',
                function first(req, res, next) {
                    order.push('first');
                    next();
                },
                [
                    function second(req, res, next) {
                        order.push('second');
                        res.send(200, 'hi');
                        next();
                    }
                ]
            );

            server.listen(0, '127.0.0.1', function() {
                var port = server.address().port;
                http.get({ host: '127.0.0.1', port: port, path: '/hello' }, function(res) {
                    var body = '';
                    res.setEncoding('utf8');
                    res.on('data', function(d) {
                        body += d;
                    });
                    res.on('end', function() {
                        try {
                            assert.strictEqual(res.statusCode, 200);
                            assert.strictEqual(JSON.parse(body), 'hi');
                            assert.deepStrictEqual(order, ['first', 'second']);
                        } catch (e) {
                            server.close();
                            return done(e);
                        }
                        server.close(function() {
                            done();
                        });
                    });
                }).on('error', function(e) {
                    server.close();
                    done(e);
                });
            });
        });
    });
});
