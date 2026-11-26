var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function() {
    var server;

    function handler(req, res, next) {
        next();
    }

    beforeEach(function() {
        server = restify.createServer({ name: 'tgtg-test' });
    });

    afterEach(function() {
        sinon.restore();
    });

    describe('method mapping', function() {
        var methods = {
            get: 'GET',
            post: 'POST',
            put: 'PUT',
            patch: 'PATCH',
            del: 'DELETE',
            head: 'HEAD',
            opts: 'OPTIONS'
        };

        Object.keys(methods).forEach(function(fn) {
            it(fn + '() mounts with HTTP method ' + methods[fn], function() {
                var stub = sinon.stub(server.router, 'mount').returns({
                    name: 'stubbed'
                });

                server[fn]('/foo', handler);

                assert.strictEqual(stub.callCount, 1);
                assert.strictEqual(stub.firstCall.args[0].method, methods[fn]);
                assert.strictEqual(stub.firstCall.args[0].path, '/foo');
            });
        });
    });

    describe('return value', function() {
        it('returns the route name from router.mount', function() {
            sinon.stub(server.router, 'mount').returns({ name: 'my-route' });
            var result = server.get('/foo', handler);
            assert.strictEqual(result, 'my-route');
        });

        it('returns the custom name when opts.name given (real router)', function() {
            var result = server.get({ path: '/foo', name: 'customName' }, handler);
            assert.strictEqual(result, 'customName');
        });

        it('returns a non-empty string name for a string path (real router)', function() {
            var result = server.post('/bar', handler);
            assert.strictEqual(typeof result, 'string');
            assert.ok(result.length > 0);
        });

        it('returns a string name for a RegExp path (real router)', function() {
            var result = server.get(/^\/regex\/path/, handler);
            assert.strictEqual(typeof result, 'string');
            assert.ok(result.length > 0);
        });
    });

    describe('path / opts handling', function() {
        it('wraps a string into opts.path', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get('/abc', handler);
            assert.strictEqual(stub.firstCall.args[0].path, '/abc');
        });

        it('wraps a RegExp into opts.path', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            var re = /^\/abc/;
            server.get(re, handler);
            assert.strictEqual(stub.firstCall.args[0].path, re);
        });

        it('accepts an options object with path', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get({ path: '/abc', name: 'n' }, handler);
            var opts = stub.firstCall.args[0];
            assert.strictEqual(opts.path, '/abc');
            assert.strictEqual(opts.name, 'n');
            assert.strictEqual(opts.method, 'GET');
        });

        it('falls back to opts.url when path is missing', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get({ url: '/from-url' }, handler);
            assert.strictEqual(stub.firstCall.args[0].path, '/from-url');
        });

        it('prefers opts.path over opts.url', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get({ path: '/p', url: '/u' }, handler);
            assert.strictEqual(stub.firstCall.args[0].path, '/p');
        });

        it('does not mutate the caller-supplied options object', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            var input = { url: '/orig', method: 'SOMETHING' };
            server.post(input, handler);

            assert.deepStrictEqual(input, { url: '/orig', method: 'SOMETHING' });
            var passed = stub.firstCall.args[0];
            assert.notStrictEqual(passed, input);
            assert.strictEqual(passed.method, 'POST');
            assert.strictEqual(passed.path, '/orig');
        });

        it('overrides opts.method with the factory method', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.put({ path: '/x', method: 'GET' }, handler);
            assert.strictEqual(stub.firstCall.args[0].method, 'PUT');
        });
    });

    describe('handlers / chain', function() {
        it('passes a chain as second argument to router.mount', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get('/x', handler);
            assert.strictEqual(stub.firstCall.args.length, 2);
            assert.ok(stub.firstCall.args[1]);
            assert.strictEqual(typeof stub.firstCall.args[1], 'object');
        });

        it('chain contains all variadic handlers', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get('/x', handler, handler, handler);
            var chain = stub.firstCall.args[1];
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 3);
            }
        });

        it('flattens nested arrays of handlers', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get('/x', [handler, handler], handler, [[handler]]);
            var chain = stub.firstCall.args[1];
            if (typeof chain.count === 'function') {
                assert.strictEqual(chain.count(), 4);
            }
        });

        it('calls mount with `this` as the router', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            server.get('/x', handler);
            assert.strictEqual(stub.firstCall.thisValue, server.router);
        });
    });

    describe('argument validation', function() {
        it('throws TypeError when called with no arguments', function() {
            assert.throws(function() {
                server.get();
            }, TypeError);
        });

        it('throws TypeError for a numeric path', function() {
            assert.throws(function() {
                server.get(123, handler);
            }, /path \(string\) required/);
        });

        it('throws TypeError for a function as first argument', function() {
            assert.throws(function() {
                server.post(handler);
            }, TypeError);
        });

        it('throws TypeError for undefined path', function() {
            assert.throws(function() {
                server.get(undefined, handler);
            }, TypeError);
        });

        it('throws TypeError when handler is missing (string path)', function() {
            assert.throws(function() {
                server.get('/foo');
            }, /handler \(function\) required/);
        });

        it('throws TypeError when handler is missing (object opts)', function() {
            assert.throws(function() {
                server.get({ path: '/foo' });
            }, /handler \(function\) required/);
        });

        it('does not call router.mount when validation fails', function() {
            var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
            assert.throws(function() {
                server.get('/foo');
            }, TypeError);
            assert.strictEqual(stub.callCount, 0);
        });
    });
});
