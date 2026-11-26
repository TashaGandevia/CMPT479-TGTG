'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib');

describe('serverMethodFactory (via server route methods)', function () {
    var server;

    function noop(req, res, next) {
        next();
    }

    beforeEach(function () {
        server = restify.createServer({ name: 'test-server' });
    });

    afterEach(function () {
        sinon.restore();
    });

    describe('HTTP method mapping', function () {
        var mapping = {
            get: 'GET',
            post: 'POST',
            put: 'PUT',
            patch: 'PATCH',
            del: 'DELETE',
            head: 'HEAD',
            opts: 'OPTIONS'
        };

        Object.keys(mapping).forEach(function (fn) {
            it('server.' + fn + ' mounts with method ' + mapping[fn], function () {
                var stub = sinon
                    .stub(server.router, 'mount')
                    .returns({ name: 'stubbed' });

                server[fn]('/foo', noop);

                assert.strictEqual(stub.callCount, 1);
                assert.strictEqual(stub.firstCall.args[0].method, mapping[fn]);
                assert.strictEqual(stub.firstCall.args[0].path, '/foo');
            });
        });
    });

    describe('argument validation', function () {
        it('throws TypeError when called with no arguments', function () {
            assert.throws(function () {
                server.get();
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a number', function () {
            assert.throws(function () {
                server.get(123, noop);
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when opts is a function', function () {
            assert.throws(function () {
                server.post(noop, noop);
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when handler is missing (string path)', function () {
            assert.throws(function () {
                server.get('/foo');
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when handler is missing (object opts)', function () {
            assert.throws(function () {
                server.put({ path: '/foo' });
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('throws TypeError when handler is missing (RegExp path)', function () {
            assert.throws(function () {
                server.get(/^\/foo/);
            }, function (err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });
    });

    describe('opts normalisation', function () {
        it('wraps a string path into opts.path', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get('/bar', noop);

            assert.strictEqual(stub.firstCall.args[0].path, '/bar');
        });

        it('wraps a RegExp into opts.path', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });
            var re = /^\/regex/;

            server.get(re, noop);

            assert.strictEqual(stub.firstCall.args[0].path, re);
            assert.strictEqual(stub.firstCall.args[0].method, 'GET');
        });

        it('uses opts.path from an object', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get({ path: '/objpath', name: 'abc' }, noop);

            var passed = stub.firstCall.args[0];
            assert.strictEqual(passed.path, '/objpath');
            assert.strictEqual(passed.name, 'abc');
            assert.strictEqual(passed.method, 'GET');
        });

        it('falls back to opts.url when path is absent', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get({ url: '/fromurl' }, noop);

            assert.strictEqual(stub.firstCall.args[0].path, '/fromurl');
        });

        it('prefers opts.path over opts.url', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get({ path: '/p', url: '/u' }, noop);

            assert.strictEqual(stub.firstCall.args[0].path, '/p');
        });

        it('overrides a method supplied in opts', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.post({ path: '/m', method: 'GET' }, noop);

            assert.strictEqual(stub.firstCall.args[0].method, 'POST');
        });

        it('does not mutate the caller\'s opts object', function () {
            sinon.stub(server.router, 'mount').returns({ name: 'stubbed' });
            var opts = { url: '/immut' };

            server.get(opts, noop);

            assert.deepStrictEqual(opts, { url: '/immut' });
        });
    });

    describe('handlers', function () {
        it('passes a chain containing all variadic handlers', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get('/h', noop, noop, noop);

            var chain = stub.firstCall.args[1];
            assert.ok(chain);
            assert.strictEqual(chain.count(), 3);
        });

        it('flattens nested arrays of handlers', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get('/h', noop, [noop, [noop]], noop);

            assert.strictEqual(stub.firstCall.args[1].count(), 4);
        });

        it('accepts a single array of handlers', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get('/h', [noop, noop]);

            assert.strictEqual(stub.firstCall.args[1].count(), 2);
        });

        it('invokes router.mount with the server as `this` router', function () {
            var stub = sinon
                .stub(server.router, 'mount')
                .returns({ name: 'stubbed' });

            server.get('/ctx', noop);

            assert.ok(stub.calledOn(server.router));
        });
    });

    describe('return value', function () {
        it('returns the route name from router.mount', function () {
            sinon.stub(server.router, 'mount').returns({ name: 'my-route' });

            var result = server.get('/ret', noop);

            assert.strictEqual(result, 'my-route');
        });

        it('returns the explicit name given in opts with real router', function () {
            var result = server.get({ path: '/named', name: 'namedroute' }, noop);

            assert.strictEqual(result, 'namedroute');
        });

        it('returns a non-empty string name for a real route', function () {
            var result = server.post('/realroute', noop);

            assert.strictEqual(typeof result, 'string');
            assert.ok(result.length > 0);
        });
    });
});
