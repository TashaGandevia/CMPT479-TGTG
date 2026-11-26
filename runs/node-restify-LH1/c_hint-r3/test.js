'use strict';

var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    function handler(req, res, next) {
        next();
    }

    beforeEach(function() {
        server = restify.createServer({ name: 'test-server' });
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('argument validation', function() {
        it('should throw TypeError when opts is undefined', function() {
            assert.throws(function() {
                server.get();
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('should throw TypeError when opts is a number', function() {
            assert.throws(function() {
                server.get(123, handler);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('should throw TypeError when opts is a function', function() {
            assert.throws(function() {
                server.post(handler, handler);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /path \(string\) required/.test(err.message)
                );
            });
        });

        it('should throw TypeError when no handler is given (string)', function() {
            assert.throws(function() {
                server.get('/foo');
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('should throw TypeError when no handler is given (object)', function() {
            assert.throws(function() {
                server.put({ path: '/foo' });
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('should throw TypeError when no handler is given (RegExp)', function() {
            assert.throws(function() {
                server.del(/^\/foo/);
            }, function(err) {
                return (
                    err instanceof TypeError &&
                    /handler \(function\) required/.test(err.message)
                );
            });
        });

        it('should not call router.mount when validation fails', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'x'
            });

            assert.throws(function() {
                server.get('/foo');
            });
            assert.throws(function() {
                server.get(42, handler);
            });
            assert.strictEqual(mount.callCount, 0);
        });
    });

    describe('mounting', function() {
        it('should convert a string path into opts and return route name', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'my-route'
            });

            var result = server.get('/foo', handler);

            assert.strictEqual(result, 'my-route');
            assert.strictEqual(mount.callCount, 1);
            var opts = mount.firstCall.args[0];
            assert.strictEqual(opts.path, '/foo');
            assert.strictEqual(opts.method, 'GET');
        });

        it('should convert a RegExp path into opts', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'regex-route'
            });
            var re = /^\/foo\/(\d+)/;

            var result = server.get(re, handler);

            assert.strictEqual(result, 'regex-route');
            var opts = mount.firstCall.args[0];
            assert.strictEqual(opts.path, re);
            assert.strictEqual(opts.method, 'GET');
        });

        it('should accept an options object with path', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'obj-route'
            });

            var result = server.post({ path: '/bar', name: 'custom' }, handler);

            assert.strictEqual(result, 'obj-route');
            var opts = mount.firstCall.args[0];
            assert.strictEqual(opts.path, '/bar');
            assert.strictEqual(opts.name, 'custom');
            assert.strictEqual(opts.method, 'POST');
        });

        it('should fall back to opts.url when path is missing', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get({ url: '/from-url' }, handler);

            assert.strictEqual(mount.firstCall.args[0].path, '/from-url');
        });

        it('should prefer opts.path over opts.url', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get({ path: '/p', url: '/u' }, handler);

            assert.strictEqual(mount.firstCall.args[0].path, '/p');
        });

        it('should not mutate the caller-supplied options object', function() {
            sinon.stub(server.router, 'mount').returns({ name: 'r' });
            var input = { url: '/orig', method: 'SOMETHING' };

            server.get(input, handler);

            assert.deepStrictEqual(input, {
                url: '/orig',
                method: 'SOMETHING'
            });
            assert.strictEqual(input.path, undefined);
        });

        it('should override a method supplied in opts', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get({ path: '/x', method: 'POST' }, handler);

            assert.strictEqual(mount.firstCall.args[0].method, 'GET');
        });

        it('should pass a chain as second argument to router.mount', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get('/chain', handler);

            var chain = mount.firstCall.args[1];
            assert.ok(chain);
            assert.strictEqual(typeof chain, 'object');
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 1);
            }
        });

        it('should flatten multiple and nested handlers', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get('/chain', handler, [handler, [handler]], handler);

            var chain = mount.firstCall.args[1];
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 4);
            }
        });

        it('should use the server router as `this.router`', function() {
            var mount = sinon.stub(server.router, 'mount').returns({
                name: 'r'
            });

            server.get('/x', handler);

            assert.strictEqual(mount.callCount, 1);
            assert.strictEqual(mount.firstCall.thisValue, server.router);
        });
    });

    describe('HTTP method mapping', function() {
        var mapping = {
            get: 'GET',
            post: 'POST',
            put: 'PUT',
            patch: 'PATCH',
            del: 'DELETE',
            head: 'HEAD',
            opts: 'OPTIONS'
        };

        Object.keys(mapping).forEach(function(fn) {
            it('server.' + fn + ' should mount with method ' + mapping[fn], function() {
                var mount = sinon.stub(server.router, 'mount').returns({
                    name: 'r'
                });

                server[fn]('/m', handler);

                assert.strictEqual(mount.callCount, 1);
                assert.strictEqual(mount.firstCall.args[0].method, mapping[fn]);
                assert.strictEqual(mount.firstCall.args[0].path, '/m');
            });
        });
    });

    describe('with the real router', function() {
        it('should return a string route name', function() {
            var name = server.get('/real', handler);

            assert.strictEqual(typeof name, 'string');
            assert.ok(name.length > 0);
        });

        it('should return the custom name when provided', function() {
            var name = server.get({ name: 'bar', path: '/named' }, handler);

            assert.strictEqual(name, 'bar');
        });

        it('should return distinct names for different routes', function() {
            var a = server.get('/a', handler);
            var b = server.post('/a', handler);

            assert.notStrictEqual(a, b);
        });

        it('should accept nested handler arrays without throwing', function() {
            assert.doesNotThrow(function() {
                server.get('/nested', handler, [handler, [handler]]);
            });
        });

        it('should throw when a handler is not a function', function() {
            assert.throws(function() {
                server.get('/bad', 'not-a-function');
            });
        });
    });
});
