'use strict';

var assert = require('assert');
var http = require('http');
var restify = require('../lib/index.js');

function makeServer() {
    return restify.createServer({ name: 'factory-test' });
}

function listen(server) {
    return new Promise(function (resolve, reject) {
        server.once('error', reject);
        server.listen(0, '127.0.0.1', function () {
            resolve(server.address().port);
        });
    });
}

function close(server) {
    return new Promise(function (resolve) {
        server.close(function () {
            resolve();
        });
    });
}

function request(port, method, path) {
    return new Promise(function (resolve, reject) {
        var req = http.request(
            { host: '127.0.0.1', port: port, method: method, path: path },
            function (res) {
                var body = '';
                res.setEncoding('utf8');
                res.on('data', function (c) {
                    body += c;
                });
                res.on('end', function () {
                    resolve({ status: res.statusCode, body: body });
                });
            }
        );
        req.on('error', reject);
        req.end();
    });
}

describe('serverMethodFactory (via server route methods)', function () {
    describe('argument validation', function () {
        it('throws TypeError when path is a number', function () {
            var server = makeServer();
            assert.throws(function () {
                server.get(123, function (req, res, next) {
                    next();
                });
            }, TypeError);
        });

        it('throws TypeError "path (string) required" when called with no args', function () {
            var server = makeServer();
            assert.throws(
                function () {
                    server.get();
                },
                function (err) {
                    return (
                        err instanceof TypeError &&
                        /path \(string\) required/.test(err.message)
                    );
                }
            );
        });

        it('throws TypeError when path is undefined', function () {
            var server = makeServer();
            assert.throws(function () {
                server.post(undefined, function (req, res, next) {
                    next();
                });
            }, TypeError);
        });

        it('throws TypeError "handler (function) required" when only a string path is given', function () {
            var server = makeServer();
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

        it('throws TypeError when only an options object is given', function () {
            var server = makeServer();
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

        it('throws TypeError when only a RegExp is given', function () {
            var server = makeServer();
            assert.throws(function () {
                server.get(/^\/foo/);
            }, TypeError);
        });
    });

    describe('return value', function () {
        it('returns a non-empty string route name for a string path', function () {
            var server = makeServer();
            var name = server.get('/users', function (req, res, next) {
                res.send('ok');
                next();
            });
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns a string route name for a RegExp path', function () {
            var server = makeServer();
            var name = server.get(/^\/re\/(\d+)/, function (req, res, next) {
                res.send('ok');
                next();
            });
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns the custom name when opts.name is provided', function () {
            var server = makeServer();
            var name = server.get(
                { path: '/named', name: 'customname' },
                function (req, res, next) {
                    res.send('ok');
                    next();
                }
            );
            assert.strictEqual(name, 'customname');
        });

        it('returns different names for different methods on the same path', function () {
            var server = makeServer();
            var h = function (req, res, next) {
                res.send('ok');
                next();
            };
            var a = server.get('/same', h);
            var b = server.post('/same', h);
            assert.notStrictEqual(a, b);
        });

        it('accepts opts.url as a fallback for opts.path', function () {
            var server = makeServer();
            var name = server.get({ url: '/via-url' }, function (req, res, next) {
                res.send('ok');
                next();
            });
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });
    });

    describe('options handling', function () {
        it('does not mutate the caller-supplied options object', function () {
            var server = makeServer();
            var opts = { path: '/immutable', name: 'immutablename' };
            server.get(opts, function (req, res, next) {
                res.send('ok');
                next();
            });
            assert.deepStrictEqual(opts, {
                path: '/immutable',
                name: 'immutablename'
            });
            assert.strictEqual(opts.method, undefined);
        });

        it('overrides any method supplied in options with the factory method', function () {
            var server = makeServer();
            var port;
            return listen(server)
                .then(function (p) {
                    port = p;
                    server.get(
                        { path: '/override', method: 'POST' },
                        function (req, res, next) {
                            res.send('got');
                            next();
                        }
                    );
                    return request(port, 'GET', '/override');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    return request(port, 'POST', '/override');
                })
                .then(function (res) {
                    assert.notStrictEqual(res.status, 200);
                    return close(server);
                });
        });
    });

    describe('routing behaviour', function () {
        it('registers routes for each HTTP method helper', function () {
            var server = makeServer();
            var port;
            var methods = [
                ['get', 'GET'],
                ['post', 'POST'],
                ['put', 'PUT'],
                ['patch', 'PATCH'],
                ['del', 'DELETE']
            ];
            return listen(server)
                .then(function (p) {
                    port = p;
                    methods.forEach(function (m) {
                        server[m[0]]('/m', function (req, res, next) {
                            res.send(200, m[1]);
                            next();
                        });
                    });
                    return methods.reduce(function (chain, m) {
                        return chain.then(function () {
                            return request(port, m[1], '/m').then(function (
                                res
                            ) {
                                assert.strictEqual(res.status, 200);
                                assert.strictEqual(
                                    JSON.parse(res.body),
                                    m[1]
                                );
                            });
                        });
                    }, Promise.resolve());
                })
                .then(function () {
                    return close(server);
                });
        });

        it('registers a HEAD route', function () {
            var server = makeServer();
            return listen(server)
                .then(function (port) {
                    server.head('/h', function (req, res, next) {
                        res.send(200);
                        next();
                    });
                    return request(port, 'HEAD', '/h');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    return close(server);
                });
        });

        it('registers an OPTIONS route', function () {
            var server = makeServer();
            return listen(server)
                .then(function (port) {
                    server.opts('/o', function (req, res, next) {
                        res.send(200, 'options');
                        next();
                    });
                    return request(port, 'OPTIONS', '/o');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    return close(server);
                });
        });

        it('runs multiple handlers in order', function () {
            var server = makeServer();
            var order = [];
            return listen(server)
                .then(function (port) {
                    server.get(
                        '/multi',
                        function (req, res, next) {
                            order.push(1);
                            next();
                        },
                        function (req, res, next) {
                            order.push(2);
                            res.send('done');
                            next();
                        }
                    );
                    return request(port, 'GET', '/multi');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    assert.deepStrictEqual(order, [1, 2]);
                    return close(server);
                });
        });

        it('accepts nested arrays of handlers mixed with plain handlers', function () {
            var server = makeServer();
            var order = [];
            function mk(n) {
                return function (req, res, next) {
                    order.push(n);
                    next();
                };
            }
            return listen(server)
                .then(function (port) {
                    server.get(
                        '/nested',
                        mk(1),
                        [mk(2), [mk(3)]],
                        mk(4),
                        function (req, res, next) {
                            res.send('ok');
                            next();
                        }
                    );
                    return request(port, 'GET', '/nested');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    assert.deepStrictEqual(order, [1, 2, 3, 4]);
                    return close(server);
                });
        });

        it('routes requests matching a RegExp path', function () {
            var server = makeServer();
            return listen(server)
                .then(function (port) {
                    server.get(/^\/items\/(\d+)$/, function (req, res, next) {
                        res.send(200, 'item');
                        next();
                    });
                    return request(port, 'GET', '/items/42');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    assert.strictEqual(JSON.parse(res.body), 'item');
                    return close(server);
                });
        });

        it('routes requests for a route registered through opts.url', function () {
            var server = makeServer();
            return listen(server)
                .then(function (port) {
                    server.get({ url: '/by-url' }, function (req, res, next) {
                        res.send(200, 'url');
                        next();
                    });
                    return request(port, 'GET', '/by-url');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    assert.strictEqual(JSON.parse(res.body), 'url');
                    return close(server);
                });
        });

        it('prefers opts.path over opts.url', function () {
            var server = makeServer();
            var port;
            return listen(server)
                .then(function (p) {
                    port = p;
                    server.get(
                        { path: '/the-path', url: '/the-url' },
                        function (req, res, next) {
                            res.send(200, 'path');
                            next();
                        }
                    );
                    return request(port, 'GET', '/the-path');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    return request(port, 'GET', '/the-url');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 404);
                    return close(server);
                });
        });

        it('exposes path parameters to the handler', function () {
            var server = makeServer();
            return listen(server)
                .then(function (port) {
                    server.get('/users/:id', function (req, res, next) {
                        res.send(200, req.params.id);
                        next();
                    });
                    return request(port, 'GET', '/users/abc');
                })
                .then(function (res) {
                    assert.strictEqual(res.status, 200);
                    assert.strictEqual(JSON.parse(res.body), 'abc');
                    return close(server);
                });
        });
    });
});
