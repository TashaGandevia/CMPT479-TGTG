'use strict';

var assert = require('assert');
var http = require('http');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function () {
    var server;

    function noop(req, res, next) {
        res.send(200, 'ok');
        next();
    }

    function listen(done) {
        server.listen(0, '127.0.0.1', done);
    }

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
                res.on('data', function (c) {
                    body += c;
                });
                res.on('end', function () {
                    cb(null, res, body);
                });
            }
        );
        req.on('error', cb);
        req.end();
    }

    beforeEach(function () {
        server = restify.createServer({ name: 'test-server' });
    });

    afterEach(function (done) {
        try {
            if (server.address()) {
                server.close(function () {
                    done();
                });
                return;
            }
        } catch (e) {
            // ignore
        }
        done();
    });

    describe('argument validation', function () {
        it('throws TypeError when no path is given', function () {
            assert.throws(function () {
                server.get();
            }, TypeError);
        });

        it('throws "path (string) required" for invalid opts type', function () {
            assert.throws(
                function () {
                    server.get(123, noop);
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /path \(string\) required/.test(err.message)
                    );
                }
            );
        });

        it('throws TypeError for a function as first argument', function () {
            assert.throws(function () {
                server.post(noop);
            }, TypeError);
        });

        it('throws "handler (function) required" with only a string path', function () {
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

        it('throws "handler (function) required" with only an opts object', function () {
            assert.throws(
                function () {
                    server.post({ path: '/foo' });
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /handler \(function\) required/.test(err.message)
                    );
                }
            );
        });

        it('throws "handler (function) required" with only a RegExp', function () {
            assert.throws(function () {
                server.put(/^\/foo/);
            }, TypeError);
        });
    });

    describe('return value', function () {
        it('returns the explicit route name from opts', function () {
            var name = server.get({ path: '/named', name: 'my-route' }, noop);
            assert.strictEqual(name, 'my-route');
        });

        it('returns a non-empty string route name for a string path', function () {
            var name = server.get('/auto', noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a string route name for a RegExp path', function () {
            var name = server.get(/^\/regex\/\d+$/, noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a route name for every HTTP method function', function () {
            ['get', 'head', 'post', 'put', 'patch', 'del', 'opts'].forEach(
                function (m) {
                    var name = server[m]('/m-' + m, noop);
                    assert.strictEqual(typeof name, 'string', m);
                    assert.ok(name.length > 0, m);
                }
            );
        });
    });

    describe('options handling', function () {
        it('does not mutate the opts object passed in', function () {
            var opts = { path: '/nomutate', name: 'nomutate' };
            server.get(opts, noop);
            assert.strictEqual(opts.method, undefined);
            assert.strictEqual(opts.path, '/nomutate');
            assert.deepStrictEqual(Object.keys(opts).sort(), ['name', 'path']);
        });

        it('uses opts.url when opts.path is not provided', function (done) {
            var name = server.get({ url: '/from-url', name: 'from-url' }, noop);
            assert.strictEqual(name, 'from-url');
            listen(function () {
                request('GET', '/from-url', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(body, '"ok"');
                    done();
                });
            });
        });

        it('prefers opts.path over opts.url', function (done) {
            server.get(
                { path: '/preferred', url: '/ignored', name: 'pref' },
                noop
            );
            listen(function () {
                request('GET', '/preferred', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    request('GET', '/ignored', function (err2, res2) {
                        assert.ifError(err2);
                        assert.strictEqual(res2.statusCode, 404);
                        done();
                    });
                });
            });
        });

        it('overrides a method given in opts with the factory method', function (done) {
            server.get({ path: '/override', method: 'POST', name: 'ovr' }, noop);
            listen(function () {
                request('GET', '/override', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    done();
                });
            });
        });

        it('routes a RegExp path given directly', function (done) {
            server.get(/^\/re\/(\d+)$/, noop);
            listen(function () {
                request('GET', '/re/42', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    done();
                });
            });
        });
    });

    describe('HTTP method mapping', function () {
        var map = {
            get: 'GET',
            post: 'POST',
            put: 'PUT',
            patch: 'PATCH',
            del: 'DELETE',
            opts: 'OPTIONS'
        };

        Object.keys(map).forEach(function (fn) {
            it(fn + '() registers a ' + map[fn] + ' route', function (done) {
                var verb = map[fn];
                server[fn]('/verb', function (req, res, next) {
                    res.send(200, req.method);
                    next();
                });
                listen(function () {
                    request(verb, '/verb', function (err, res, body) {
                        assert.ifError(err);
                        assert.strictEqual(res.statusCode, 200);
                        assert.strictEqual(body, JSON.stringify(verb));
                        done();
                    });
                });
            });
        });

        it('head() registers a HEAD route', function (done) {
            server.head('/head', function (req, res, next) {
                res.send(200);
                next();
            });
            listen(function () {
                request('HEAD', '/head', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    done();
                });
            });
        });

        it('does not match a route registered for a different method', function (done) {
            server.get('/only-get', noop);
            listen(function () {
                request('POST', '/only-get', function (err, res) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 405);
                    done();
                });
            });
        });
    });

    describe('handler chain construction', function () {
        it('runs multiple handler arguments in order', function (done) {
            var calls = [];
            server.get(
                '/multi',
                function (req, res, next) {
                    calls.push('a');
                    next();
                },
                function (req, res, next) {
                    calls.push('b');
                    next();
                },
                function (req, res, next) {
                    calls.push('c');
                    res.send(200, calls.join(''));
                    next();
                }
            );
            listen(function () {
                request('GET', '/multi', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(body, '"abc"');
                    done();
                });
            });
        });

        it('flattens nested arrays of handlers', function (done) {
            var calls = [];
            function mk(tag) {
                return function (req, res, next) {
                    calls.push(tag);
                    next();
                };
            }
            server.get(
                '/nested',
                mk('a'),
                [mk('b'), [mk('c')]],
                function (req, res, next) {
                    res.send(200, calls.join(''));
                    next();
                }
            );
            listen(function () {
                request('GET', '/nested', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(body, '"abc"');
                    done();
                });
            });
        });

        it('accepts handlers together with an opts object', function (done) {
            var calls = [];
            server.post(
                { path: '/opts-handlers', name: 'oh' },
                function (req, res, next) {
                    calls.push(1);
                    next();
                },
                function (req, res, next) {
                    calls.push(2);
                    res.send(200, calls.join(','));
                    next();
                }
            );
            listen(function () {
                request('POST', '/opts-handlers', function (err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(body, '"1,2"');
                    done();
                });
            });
        });
    });
});
