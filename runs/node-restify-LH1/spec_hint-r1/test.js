var assert = require('assert');
var http = require('http');
var restify = require('../lib/index.js');

describe('serverMethodFactory (server route methods)', function() {
    var server;

    beforeEach(function() {
        server = restify.createServer({ name: 'test-server' });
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

    function noop(req, res, next) {
        res.send('ok');
        next();
    }

    function request(method, path, cb) {
        var port = server.address().port;
        var req = http.request(
            { host: '127.0.0.1', port: port, method: method, path: path },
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

    function listen(cb) {
        server.listen(0, '127.0.0.1', cb);
    }

    describe('argument validation', function() {
        it('throws TypeError when opts is undefined', function() {
            assert.throws(function() {
                server.get(undefined, noop);
            }, TypeError);
        });

        it('throws TypeError when opts is a number', function() {
            assert.throws(function() {
                server.get(123, noop);
            }, TypeError);
        });

        it('throws TypeError when opts is a function', function() {
            assert.throws(function() {
                server.post(noop);
            }, TypeError);
        });

        it('throws with the expected message for invalid path', function() {
            assert.throws(function() {
                server.put(42, noop);
            }, /path \(string\) required/);
        });

        it('throws TypeError when no handler is given (string path)', function() {
            assert.throws(function() {
                server.get('/nohandler');
            }, /handler \(function\) required/);
        });

        it('throws TypeError when no handler is given (object opts)', function() {
            assert.throws(function() {
                server.get({ path: '/nohandler' });
            }, TypeError);
        });

        it('throws TypeError when no handler is given (RegExp path)', function() {
            assert.throws(function() {
                server.get(/^\/nohandler/);
            }, TypeError);
        });
    });

    describe('return value', function() {
        it('returns a non-empty string route name for a string path', function() {
            var name = server.get('/foo', noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a string route name for a RegExp path', function() {
            var name = server.get(/^\/re\/(\d+)/, noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a string route name for an options object', function() {
            var name = server.get({ path: '/obj' }, noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('uses the provided name option for the route', function() {
            var name = server.get({ path: '/named', name: 'myroute' }, noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.indexOf('myroute') !== -1);
        });

        it('returns different names for different methods on the same path', function() {
            var g = server.get('/same', noop);
            var p = server.post('/same', noop);
            assert.notStrictEqual(g, p);
        });

        it('returns different names for different paths', function() {
            var a = server.get('/path-a', noop);
            var b = server.get('/path-b', noop);
            assert.notStrictEqual(a, b);
        });
    });

    describe('all HTTP method helpers', function() {
        ['get', 'head', 'post', 'put', 'patch', 'del', 'opts'].forEach(function(
            m
        ) {
            it('server.' + m + ' mounts a route and returns its name', function() {
                assert.strictEqual(typeof server[m], 'function');
                var name = server[m]('/method-test', noop);
                assert.strictEqual(typeof name, 'string');
                assert.ok(name.length > 0);
            });
        });

        it('routes requests with the correct HTTP method', function(done) {
            server.get('/m', function(req, res, next) {
                res.send('got');
                next();
            });
            server.post('/m', function(req, res, next) {
                res.send('posted');
                next();
            });
            server.del('/m', function(req, res, next) {
                res.send('deleted');
                next();
            });

            listen(function() {
                request('GET', '/m', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(body, '"got"');
                    request('POST', '/m', function(err2, res2, body2) {
                        assert.ifError(err2);
                        assert.strictEqual(body2, '"posted"');
                        request('DELETE', '/m', function(err3, res3, body3) {
                            assert.ifError(err3);
                            assert.strictEqual(body3, '"deleted"');
                            done();
                        });
                    });
                });
            });
        });
    });

    describe('options handling', function() {
        it('does not mutate the caller-provided options object', function() {
            var opts = { path: '/immutable' };
            server.get(opts, noop);
            assert.deepStrictEqual(opts, { path: '/immutable' });
            assert.strictEqual(opts.method, undefined);
        });

        it('overrides a conflicting method in options with the helper method', function(done) {
            server.get(
                { path: '/override', method: 'POST' },
                function(req, res, next) {
                    res.send('from-get');
                    next();
                }
            );
            listen(function() {
                request('GET', '/override', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(body, '"from-get"');
                    done();
                });
            });
        });

        it('accepts url as an alias for path', function(done) {
            var name = server.get({ url: '/via-url' }, function(req, res, next) {
                res.send('url-ok');
                next();
            });
            assert.strictEqual(typeof name, 'string');
            listen(function() {
                request('GET', '/via-url', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(body, '"url-ok"');
                    done();
                });
            });
        });

        it('prefers path over url when both are given', function(done) {
            server.get({ path: '/preferred', url: '/ignored' }, function(
                req,
                res,
                next
            ) {
                res.send('yes');
                next();
            });
            listen(function() {
                request('GET', '/preferred', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    request('GET', '/ignored', function(err2, res2) {
                        assert.ifError(err2);
                        assert.strictEqual(res2.statusCode, 404);
                        done();
                    });
                });
            });
        });

        it('supports RegExp paths when routing', function(done) {
            server.get(/^\/re\/(\d+)$/, function(req, res, next) {
                res.send('re-ok');
                next();
            });
            listen(function() {
                request('GET', '/re/123', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(body, '"re-ok"');
                    done();
                });
            });
        });
    });

    describe('handler arguments', function() {
        it('runs multiple handlers in order', function(done) {
            var calls = [];
            server.get(
                '/multi',
                function(req, res, next) {
                    calls.push(1);
                    next();
                },
                function(req, res, next) {
                    calls.push(2);
                    next();
                },
                function(req, res, next) {
                    calls.push(3);
                    res.send('done');
                    next();
                }
            );
            listen(function() {
                request('GET', '/multi', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(calls, [1, 2, 3]);
                    done();
                });
            });
        });

        it('accepts nested arrays of handlers mixed with functions', function(done) {
            var calls = [];
            function h(n) {
                return function(req, res, next) {
                    calls.push(n);
                    next();
                };
            }
            server.get(
                '/nested',
                h(1),
                [h(2), [h(3), h(4)]],
                h(5),
                function(req, res, next) {
                    res.send('end');
                    next();
                }
            );
            listen(function() {
                request('GET', '/nested', function(err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.deepStrictEqual(calls, [1, 2, 3, 4, 5]);
                    done();
                });
            });
        });

        it('accepts options object followed by handlers', function(done) {
            server.post(
                { path: '/opts-handlers' },
                function(req, res, next) {
                    req.mark = true;
                    next();
                },
                function(req, res, next) {
                    res.send(req.mark ? 'marked' : 'unmarked');
                    next();
                }
            );
            listen(function() {
                request('POST', '/opts-handlers', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(body, '"marked"');
                    done();
                });
            });
        });
    });
});
