'use strict';

var assert = require('assert');
var http = require('http');
var sinon = require('sinon');

var restify = require('../lib/index.js');

describe('serverMethodFactory (via server.get/post/...)', function () {
    var server;

    beforeEach(function () {
        server = restify.createServer({ name: 'factory-test' });
    });

    afterEach(function (done) {
        sinon.restore();
        try {
            server.close(function () {
                done();
            });
        } catch (e) {
            done();
        }
    });

    function request(method, path, cb) {
        var req = http.request(
            {
                host: '127.0.0.1',
                port: server.address().port,
                method: method,
                path: path
            },
            function (res) {
                var body = '';
                res.setEncoding('utf8');
                res.on('data', function (d) {
                    body += d;
                });
                res.on('end', function () {
                    cb(null, res, body);
                });
            }
        );
        req.on('error', cb);
        req.end();
    }

    describe('argument validation', function () {
        it('should throw TypeError when opts is undefined', function () {
            assert.throws(function () {
                server.get();
            }, TypeError);
        });

        it('should throw TypeError with message when opts is a number', function () {
            assert.throws(
                function () {
                    server.get(42, function (req, res, next) {
                        next();
                    });
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /path \(string\) required/.test(err.message)
                    );
                }
            );
        });

        it('should throw TypeError when opts is a function', function () {
            assert.throws(function () {
                server.post(function () {}, function () {});
            }, TypeError);
        });

        it('should throw TypeError when no handler given (string path)', function () {
            assert.throws(
                function () {
                    server.get('/foo');
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /handler \(function\) required/.test(err.message)
                    );
                }
            );
        });

        it('should throw TypeError when no handler given (object opts)', function () {
            assert.throws(
                function () {
                    server.put({ path: '/foo' });
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /handler \(function\) required/.test(err.message)
                    );
                }
            );
        });

        it('should throw TypeError when no handler given (RegExp path)', function () {
            assert.throws(function () {
                server.del(/^\/foo/);
            }, TypeError);
        });
    });

    describe('return value', function () {
        it('should return a route name string for a string path', function () {
            var name = server.get('/foo', function (req, res, next) {
                next();
            });
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('should return the explicit name given in opts', function () {
            var name = server.get(
                { path: '/foo', name: 'my-custom-route' },
                function (req, res, next) {
                    next();
                }
            );
            assert.strictEqual(name, 'my-custom-route');
        });

        it('should return different names for different routes', function () {
            var h = function (req, res, next) {
                next();
            };
            var a = server.get('/a', h);
            var b = server.get('/b', h);
            assert.notStrictEqual(a, b);
        });

        it('should accept a RegExp path', function () {
            var name = server.get(/^\/regex\/.*/, function (req, res, next) {
                next();
            });
            assert.strictEqual(typeof name, 'string');
        });
    });

    describe('options passed to router.mount', function () {
        it('should convert string path into opts with path and method', function () {
            var spy = sinon.spy(server.router, 'mount');
            server.get('/foo', function (req, res, next) {
                next();
            });
            assert.strictEqual(spy.callCount, 1);
            var opts = spy.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.method, 'GET');
        });

        it('should convert RegExp into opts.path', function () {
            var spy = sinon.spy(server.router, 'mount');
            var re = /^\/foo/;
            server.get(re, function (req, res, next) {
                next();
            });
            assert.strictEqual(spy.firstCall.args[0].path, re);
        });

        it('should use the proper HTTP method for each helper', function () {
            var spy = sinon.spy(server.router, 'mount');
            var h = function (req, res, next) {
                next();
            };
            server.get('/m1', h);
            server.post('/m2', h);
            server.put('/m3', h);
            server.patch('/m4', h);
            server.del('/m5', h);
            server.head('/m6', h);
            server.opts('/m7', h);
            var methods = spy.args.map(function (a) {
                return a[0].method;
            });
            assert.deepStrictEqual(methods, [
                'GET',
                'POST',
                'PUT',
                'PATCH',
                'DELETE',
                'HEAD',
                'OPTIONS'
            ]);
        });

        it('should fall back to opts.url when opts.path is missing', function () {
            var spy = sinon.spy(server.router, 'mount');
            server.get({ url: '/from-url' }, function (req, res, next) {
                next();
            });
            assert.strictEqual(spy.firstCall.args[0].path, '/from-url');
        });

        it('should prefer opts.path over opts.url', function () {
            var spy = sinon.spy(server.router, 'mount');
            server.get(
                { path: '/from-path', url: '/from-url' },
                function (req, res, next) {
                    next();
                }
            );
            assert.strictEqual(spy.firstCall.args[0].path, '/from-path');
        });

        it('should not mutate the caller-supplied opts object', function () {
            var original = { path: '/immutable', name: 'immutable-route' };
            server.post(original, function (req, res, next) {
                next();
            });
            assert.deepStrictEqual(original, {
                path: '/immutable',
                name: 'immutable-route'
            });
            assert.strictEqual(original.method, undefined);
        });

        it('should override a caller supplied method with the helper method', function () {
            var spy = sinon.spy(server.router, 'mount');
            server.get(
                { path: '/override', method: 'POST' },
                function (req, res, next) {
                    next();
                }
            );
            assert.strictEqual(spy.firstCall.args[0].method, 'GET');
        });

        it('should pass a chain as second argument to mount', function () {
            var spy = sinon.spy(server.router, 'mount');
            server.get(
                '/chain',
                function (req, res, next) {
                    next();
                },
                function (req, res, next) {
                    next();
                }
            );
            assert.strictEqual(spy.firstCall.args.length >= 2, true);
            var chain = spy.firstCall.args[1];
            assert.ok(chain);
            assert.strictEqual(chain.count(), 2);
        });

        it('should flatten nested arrays of handlers', function () {
            var spy = sinon.spy(server.router, 'mount');
            var h = function (req, res, next) {
                next();
            };
            server.get('/nested', h, [h, [h, h]], h);
            assert.strictEqual(spy.firstCall.args[1].count(), 5);
        });
    });

    describe('request handling', function () {
        it('should invoke handlers for the registered method and path', function (done) {
            server.get('/hello', function (req, res, next) {
                res.send(200, 'hi');
                next();
            });
            server.listen(0, '127.0.0.1', function () {
                request('GET', '/hello', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'hi');
                    done();
                });
            });
        });

        it('should run multiple handlers in order', function (done) {
            var order = [];
            server.post(
                '/order',
                function (req, res, next) {
                    order.push(1);
                    next();
                },
                [
                    function (req, res, next) {
                        order.push(2);
                        next();
                    },
                    function (req, res, next) {
                        order.push(3);
                        next();
                    }
                ],
                function (req, res, next) {
                    order.push(4);
                    res.send(200, order);
                    next();
                }
            );
            server.listen(0, '127.0.0.1', function () {
                request('POST', '/order', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(JSON.parse(body), [1, 2, 3, 4]);
                    done();
                });
            });
        });

        it('should not match a different HTTP method', function (done) {
            server.get('/only-get', function (req, res, next) {
                res.send(200, 'ok');
                next();
            });
            server.listen(0, '127.0.0.1', function () {
                request('POST', '/only-get', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 405);
                    done();
                });
            });
        });

        it('should route using opts.url when path is absent', function (done) {
            server.get({ url: '/via-url' }, function (req, res, next) {
                res.send(200, 'url');
                next();
            });
            server.listen(0, '127.0.0.1', function () {
                request('GET', '/via-url', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'url');
                    done();
                });
            });
        });

        it('should route RegExp paths', function (done) {
            server.get(/^\/re\/(\d+)$/, function (req, res, next) {
                res.send(200, req.params[0]);
                next();
            });
            server.listen(0, '127.0.0.1', function () {
                request('GET', '/re/123', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), '123');
                    done();
                });
            });
        });
    });
});
