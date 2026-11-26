var assert = require('assert');
var http = require('http');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    beforeEach(function() {
        server = restify.createServer({ name: 'tgtg-test' });
    });

    afterEach(function(done) {
        sinon.restore();
        try {
            server.close(function() {
                done();
            });
        } catch (e) {
            done();
        }
    });

    function noop(req, res, next) {
        next();
    }

    describe('argument validation', function() {
        it('throws TypeError when opts is undefined', function() {
            assert.throws(function() {
                server.get();
            }, /path \(string\) required/);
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

    describe('return value', function() {
        it('returns the route name as a string for a string path', function() {
            var name = server.get('/foo', noop);
            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('returns the custom name when provided in opts', function() {
            var name = server.get({ path: '/named', name: 'customRoute' }, noop);
            assert.strictEqual(name, 'customRoute');
        });

        it('accepts a RegExp path', function() {
            var name = server.get(/^\/regex\/\d+$/, noop);
            assert.strictEqual(typeof name, 'string');
        });

        it('accepts opts with url instead of path', function() {
            var name = server.get({ url: '/by-url', name: 'byUrl' }, noop);
            assert.strictEqual(name, 'byUrl');
        });
    });

    describe('arguments passed to router.mount', function() {
        var mountStub;

        beforeEach(function() {
            mountStub = sinon.stub(server.router, 'mount').returns({
                name: 'stubbed-name'
            });
        });

        it('returns route.name from router.mount', function() {
            assert.strictEqual(server.get('/x', noop), 'stubbed-name');
            assert.strictEqual(mountStub.callCount, 1);
        });

        it('wraps string path into opts with path and method', function() {
            server.get('/x', noop);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, '/x');
            assert.strictEqual(opts.method, 'GET');
        });

        it('wraps RegExp path into opts', function() {
            var re = /^\/abc/;
            server.get(re, noop);
            var opts = mountStub.firstCall.args[0];
            assert.strictEqual(opts.path, re);
            assert.strictEqual(opts.method, 'GET');
        });

        it('sets the correct HTTP method for each route method', function() {
            var map = {
                get: 'GET',
                head: 'HEAD',
                post: 'POST',
                put: 'PUT',
                patch: 'PATCH',
                del: 'DELETE',
                opts: 'OPTIONS'
            };
            Object.keys(map).forEach(function(fn) {
                mountStub.resetHistory();
                server[fn]('/m', noop);
                assert.strictEqual(mountStub.callCount, 1, fn);
                assert.strictEqual(mountStub.firstCall.args[0].method, map[fn], fn);
            });
        });

        it('overrides a method specified in opts', function() {
            server.post({ path: '/x', method: 'GET' }, noop);
            assert.strictEqual(mountStub.firstCall.args[0].method, 'POST');
        });

        it('uses url as path when path is missing', function() {
            server.get({ url: '/from-url' }, noop);
            assert.strictEqual(mountStub.firstCall.args[0].path, '/from-url');
        });

        it('prefers path over url', function() {
            server.get({ path: '/p', url: '/u' }, noop);
            assert.strictEqual(mountStub.firstCall.args[0].path, '/p');
        });

        it('does not mutate the caller-supplied opts object', function() {
            var original = { url: '/orig', name: 'orig' };
            server.get(original, noop);
            assert.deepStrictEqual(original, { url: '/orig', name: 'orig' });
            assert.notStrictEqual(mountStub.firstCall.args[0], original);
            assert.strictEqual(mountStub.firstCall.args[0].name, 'orig');
        });

        it('passes a chain as the second argument to mount', function() {
            server.get('/x', noop, noop);
            var chain = mountStub.firstCall.args[1];
            assert.ok(chain);
            assert.strictEqual(typeof chain, 'object');
        });
    });

    describe('handler invocation (integration)', function() {
        function request(path, cb) {
            var port = server.address().port;
            http
                .get({ host: '127.0.0.1', port: port, path: path }, function(res) {
                    var body = '';
                    res.setEncoding('utf8');
                    res.on('data', function(c) {
                        body += c;
                    });
                    res.on('end', function() {
                        cb(null, res, body);
                    });
                })
                .on('error', cb);
        }

        it('runs variadic and nested-array handlers in order', function(done) {
            var calls = [];
            function h(label) {
                return function(req, res, next) {
                    calls.push(label);
                    next();
                };
            }
            server.get(
                '/chain',
                h('a'),
                [h('b'), [h('c')]],
                h('d'),
                function(req, res, next) {
                    calls.push('e');
                    res.send(200, 'ok');
                    next();
                }
            );

            server.listen(0, '127.0.0.1', function() {
                request('/chain', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'ok');
                    assert.deepStrictEqual(calls, ['a', 'b', 'c', 'd', 'e']);
                    done();
                });
            });
        });

        it('routes using url property in opts', function(done) {
            server.get({ url: '/via-url' }, function(req, res, next) {
                res.send(200, 'hit');
                next();
            });

            server.listen(0, '127.0.0.1', function() {
                request('/via-url', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), 'hit');
                    done();
                });
            });
        });

        it('routes using a RegExp path', function(done) {
            server.get(/^\/re\/(\d+)$/, function(req, res, next) {
                res.send(200, req.params[0]);
                next();
            });

            server.listen(0, '127.0.0.1', function() {
                request('/re/42', function(err, res, body) {
                    assert.ifError(err);
                    assert.strictEqual(res.statusCode, 200);
                    assert.strictEqual(JSON.parse(body), '42');
                    done();
                });
            });
        });
    });
});
