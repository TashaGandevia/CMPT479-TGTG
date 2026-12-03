'use strict';

var assert = require('assert');
var http = require('http');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    function noop(req, res, next) {
        next();
    }

    function startServer(cb) {
        server.listen(0, '127.0.0.1', function() {
            cb(server.address().port);
        });
    }

    function request(port, method, path, cb) {
        var req = http.request(
            { host: '127.0.0.1', port: port, method: method, path: path },
            function(res) {
                var body = '';
                res.setEncoding('utf8');
                res.on('data', function(d) {
                    body += d;
                });
                res.on('end', function() {
                    cb(null, res, body);
                });
            }
        );
        req.on('error', cb);
        req.end();
    }

    beforeEach(function() {
        server = restify.createServer();
    });

    afterEach(function(done) {
        try {
            server.close(function() {
                done();
            });
        } catch (e) {
            done();
        }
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
                server.get(123, noop);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a function', function() {
            assert.throws(function() {
                server.post(noop, noop);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is undefined', function() {
            assert.throws(function() {
                server.put(undefined, noop);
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

        it('throws when a handler is not a function', function() {
            assert.throws(function() {
                server.get('/foo', 'not a function');
            });
        });
    });

    describe('return value', function() {
        it('returns a string route name for a string path', function() {
            var name = server.get('/foo', noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a string route name for a RegExp path', function() {
            var name = server.get(/^\/regex\/.*/, noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns the custom name when opts.name is provided', function() {
            var name = server.get({ name: 'myroute', path: '/named' }, noop);
            assert.strictEqual(name, 'myroute');
        });

        it('returns different names for different routes', function() {
            var a = server.get('/alpha', noop);
            var b = server.get('/beta', noop);
            assert.notStrictEqual(a, b);
        });

        it('returns different names for different methods on same path', function() {
            var a = server.get('/same', noop);
            var b = server.post('/same', noop);
            assert.notStrictEqual(a, b);
        });
    });

    describe('opts handling', function() {
        it('accepts opts.url as an alias for opts.path', function(done) {
            var name = server.get({ url: '/viaurl' }, function(req, res, next) {
                res.send(200, 'ok-url');
                next();
            });
            assert.strictEqual(typeof name, 'string');
            startServer(function(port) {
                request(port, 'GET', '/viaurl', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.ok(/ok-url/.test(body));
                    done();
                });
            });
        });

        it('prefers opts.path over opts.url', function(done) {
            server.get({ path: '/realpath', url: '/ignored' }, function(
                req,
                res,
                next
            ) {
                res.send(200, 'real');
                next();
            });
            startServer(function(port) {
                request(port, 'GET', '/realpath', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    request(port, 'GET', '/ignored', function(err2, res2) {
                        assert.ifError(err2);
                        assert.strictEqual(res2.statusCode, 404);
                        done();
                    });
                });
            });
        });

        it('does not mutate the caller\'s opts object', function() {
            var opts = { path: '/nomutate', name: 'nomutateroute' };
            server.get(opts, noop);
            assert.deepStrictEqual(Object.keys(opts).sort(), ['name', 'path']);
            assert.strictEqual(opts.method, undefined);
            assert.strictEqual(opts.path, '/nomutate');
        });

        it('overrides any method specified in opts with the factory method', function(done) {
            server.post({ path: '/override', method: 'GET' }, function(
                req,
                res,
                next
            ) {
                res.send(200, 'posted');
                next();
            });
            startServer(function(port) {
                request(port, 'POST', '/override', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    request(port, 'GET', '/override', function(err2, res2) {
                        assert.ifError(err2);
                        assert.notStrictEqual(res2.statusCode, 200);
                        done();
                    });
                });
            });
        });
    });

    describe('routing with different HTTP methods', function() {
        var methods = {
            get: 'GET',
            post: 'POST',
            put: 'PUT',
            patch: 'PATCH',
            del: 'DELETE'
        };

        Object.keys(methods).forEach(function(fn) {
            it('server.' + fn + ' mounts a ' + methods[fn] + ' route', function(done) {
                server[fn]('/m', function(req, res, next) {
                    res.send(200, 'method:' + req.method);
                    next();
                });
                startServer(function(port) {
                    request(port, methods[fn], '/m', function(err, res, body) {
                        assert.ifError(err);
                        assert.strictEqual(res.statusCode, 200);
                        assert.ok(body.indexOf(methods[fn]) !== -1);
                        done();
                    });
                });
            });
        });

        it('server.head mounts a HEAD route', function(done) {
            server.head('/h', function(req, res, next) {
                res.send(200);
                next();
            });
            startServer(function(port) {
                request(port, 'HEAD', '/h', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    done();
                });
            });
        });

        it('server.opts mounts an OPTIONS route', function(done) {
            server.opts('/o', function(req, res, next) {
                res.send(200, 'opts');
                next();
            });
            startServer(function(port) {
                request(port, 'OPTIONS', '/o', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    done();
                });
            });
        });
    });

    describe('handler chain construction', function() {
        it('runs multiple handler arguments in order', function(done) {
            var order = [];
            server.get(
                '/multi',
                function(req, res, next) {
                    order.push(1);
                    next();
                },
                function(req, res, next) {
                    order.push(2);
                    next();
                },
                function(req, res, next) {
                    order.push(3);
                    res.send(200, 'done');
                    next();
                }
            );
            startServer(function(port) {
                request(port, 'GET', '/multi', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(order, [1, 2, 3]);
                    done();
                });
            });
        });

        it('accepts nested arrays of handlers mixed with plain handlers', function(done) {
            var order = [];
            function h(n) {
                return function(req, res, next) {
                    order.push(n);
                    next();
                };
            }
            server.get('/nested', h(1), [h(2), [h(3), h(4)]], h(5), function(
                req,
                res,
                next
            ) {
                res.send(200, 'nested');
                next();
            });
            startServer(function(port) {
                request(port, 'GET', '/nested', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(order, [1, 2, 3, 4, 5]);
                    done();
                });
            });
        });

        it('works with object opts plus a handler array', function(done) {
            server.get({ path: '/arr' }, [
                function(req, res, next) {
                    res.send(200, 'arr');
                    next();
                }
            ]);
            startServer(function(port) {
                request(port, 'GET', '/arr', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.ok(/arr/.test(body));
                    done();
                });
            });
        });
    });

    describe('path types', function() {
        it('routes requests matched by a RegExp path', function(done) {
            server.get(/^\/re\/(\d+)$/, function(req, res, next) {
                res.send(200, 'num:' + req.params[0]);
                next();
            });
            startServer(function(port) {
                request(port, 'GET', '/re/42', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.ok(/num:42/.test(body));
                    request(port, 'GET', '/re/abc', function(err2, res2) {
                        assert.ifError(err2);
                        assert.strictEqual(res2.statusCode, 404);
                        done();
                    });
                });
            });
        });

        it('routes string paths with params', function(done) {
            server.get('/users/:id', function(req, res, next) {
                res.send(200, 'user:' + req.params.id);
                next();
            });
            startServer(function(port) {
                request(port, 'GET', '/users/7', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.ok(/user:7/.test(body));
                    done();
                });
            });
        });
    });
});
