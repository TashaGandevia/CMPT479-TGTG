var assert = require('assert');
var http = require('http');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    beforeEach(function() {
        server = restify.createServer({ name: 'factory-test' });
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

    function listen(cb) {
        server.listen(0, '127.0.0.1', function() {
            cb(server.address().port);
        });
    }

    function request(port, method, path, cb) {
        var req = http.request(
            {
                host: '127.0.0.1',
                port: port,
                method: method,
                path: path,
                agent: false
            },
            function(res) {
                var body = '';
                res.setEncoding('utf8');
                res.on('data', function(c) {
                    body += c;
                });
                res.on('end', function() {
                    cb(null, res, body);
                });
            }
        );
        req.on('error', cb);
        req.end();
    }

    describe('argument validation', function() {
        it('throws TypeError when called with no arguments', function() {
            assert.throws(function() {
                server.get();
            }, TypeError);
        });

        it('throws "path (string) required" for undefined path', function() {
            assert.throws(function() {
                server.get(undefined, function() {});
            }, /path \(string\) required/);
        });

        it('throws TypeError for numeric path', function() {
            assert.throws(function() {
                server.post(123, function() {});
            }, TypeError);
        });

        it('throws TypeError for boolean path', function() {
            assert.throws(function() {
                server.put(true, function() {});
            }, /path \(string\) required/);
        });

        it('throws TypeError for function as first argument', function() {
            assert.throws(function() {
                server.get(function() {}, function() {});
            }, TypeError);
        });

        it('throws "handler (function) required" with string path only', function() {
            assert.throws(function() {
                server.get('/foo');
            }, /handler \(function\) required/);
        });

        it('throws "handler (function) required" with options object only', function() {
            assert.throws(function() {
                server.post({ path: '/foo' });
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('throws "handler (function) required" with RegExp only', function() {
            assert.throws(function() {
                server.del(/^\/foo/);
            }, /handler \(function\) required/);
        });
    });

    describe('return value', function() {
        it('returns a string route name for a string path', function() {
            var name = server.get('/foo', function(req, res, next) {
                next();
            });
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns the explicit name when opts.name is provided', function() {
            var name = server.get(
                { path: '/named', name: 'myroute' },
                function(req, res, next) {
                    next();
                }
            );
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.indexOf('myroute') !== -1);
        });

        it('returns a string name for a RegExp path', function() {
            var name = server.get(/^\/regex\/\d+$/, function(req, res, next) {
                next();
            });
            assert.strictEqual(typeof name, 'string');
        });

        it('returns different names for different routes', function() {
            var a = server.get('/a', function(req, res, next) {
                next();
            });
            var b = server.get('/b', function(req, res, next) {
                next();
            });
            assert.notStrictEqual(a, b);
        });

        it('returns different names for different methods on same path', function() {
            var a = server.get('/same', function(req, res, next) {
                next();
            });
            var b = server.post('/same', function(req, res, next) {
                next();
            });
            assert.notStrictEqual(a, b);
        });
    });

    describe('options handling', function() {
        it('does not mutate the passed options object', function() {
            var opts = { path: '/nomutate' };
            server.get(opts, function(req, res, next) {
                next();
            });
            assert.deepStrictEqual(opts, { path: '/nomutate' });
            assert.strictEqual(opts.method, undefined);
        });

        it('overrides a method specified in options', function(done) {
            server.get({ path: '/override', method: 'POST' }, function(
                req,
                res,
                next
            ) {
                res.send(200, 'ok');
                next();
            });
            listen(function(port) {
                request(port, 'GET', '/override', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'ok');
                    done();
                });
            });
        });

        it('falls back to opts.url when opts.path is missing', function(done) {
            server.get({ url: '/viaurl' }, function(req, res, next) {
                res.send(200, 'url');
                next();
            });
            listen(function(port) {
                request(port, 'GET', '/viaurl', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'url');
                    done();
                });
            });
        });

        it('prefers opts.path over opts.url', function(done) {
            server.get({ path: '/p', url: '/u' }, function(req, res, next) {
                res.send(200, 'p');
                next();
            });
            listen(function(port) {
                request(port, 'GET', '/p', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    request(port, 'GET', '/u', function(err2, res2) {
                        assert.ifError(err2);
                        assert.strictEqual(res2.statusCode, 404);
                        done();
                    });
                });
            });
        });

        it('supports RegExp paths', function(done) {
            server.get(/^\/items\/(\d+)$/, function(req, res, next) {
                res.send(200, 'item');
                next();
            });
            listen(function(port) {
                request(port, 'GET', '/items/42', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'item');
                    done();
                });
            });
        });
    });

    describe('HTTP methods', function() {
        [
            ['get', 'GET'],
            ['post', 'POST'],
            ['put', 'PUT'],
            ['patch', 'PATCH'],
            ['del', 'DELETE'],
            ['head', 'HEAD'],
            ['opts', 'OPTIONS']
        ].forEach(function(pair) {
            var fn = pair[0];
            var verb = pair[1];

            it('server.' + fn + ' registers a ' + verb + ' route', function(done) {
                var seenMethod;
                var name = server[fn]('/m', function(req, res, next) {
                    seenMethod = req.method;
                    res.send(200);
                    next();
                });
                assert.strictEqual(typeof name, 'string');
                listen(function(port) {
                    request(port, verb, '/m', function(err, res) {
                        assert.ifError(err);
                        assert.strictEqual(res.statusCode, 200);
                        assert.strictEqual(seenMethod, verb);
                        done();
                    });
                });
            });
        });

        it('does not match a different method', function(done) {
            server.get('/onlyget', function(req, res, next) {
                res.send(200);
                next();
            });
            listen(function(port) {
                request(port, 'POST', '/onlyget', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 405);
                    done();
                });
            });
        });
    });

    describe('handler chain', function() {
        it('accepts multiple handlers and runs them in order', function(done) {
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
            listen(function(port) {
                request(port, 'GET', '/multi', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(order, [1, 2, 3]);
                    done();
                });
            });
        });

        it('accepts nested arrays of handlers mixed with functions', function(done) {
            var order = [];
            function h(n) {
                return function(req, res, next) {
                    order.push(n);
                    next();
                };
            }
            server.get(
                '/nested',
                h(1),
                [h(2), [h(3)]],
                function(req, res, next) {
                    order.push(4);
                    res.send(200);
                    next();
                }
            );
            listen(function(port) {
                request(port, 'GET', '/nested', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(order, [1, 2, 3, 4]);
                    done();
                });
            });
        });

        it('accepts handlers when options object is used', function(done) {
            var called = false;
            server.post({ path: '/obj' }, function(req, res, next) {
                called = true;
                res.send(201);
                next();
            });
            listen(function(port) {
                request(port, 'POST', '/obj', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 201);
                    assert.ok(called);
                    done();
                });
            });
        });
    });
});
