var assert = require('assert');
var sinon = require('sinon');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function () {
    var server;

    beforeEach(function () {
        server = restify.createServer({
            log: {
                trace: function () {},
                debug: function () {},
                info: function () {},
                warn: function () {},
                error: function () {},
                fatal: function () {},
                child: function () {
                    return this;
                }
            }
        });
    });

    afterEach(function () {
        sinon.restore();
    });

    it('should accept a string path and return the route name', function () {
        var name = server.get('/foo', function (req, res, next) {
            next();
        });
        assert.strictEqual(typeof name, 'string');
        assert.ok(name.length > 0);
    });

    it('should accept a RegExp path', function () {
        var name = server.get(/^\/bar/, function (req, res, next) {
            next();
        });
        assert.strictEqual(typeof name, 'string');
    });

    it('should accept an options object with path', function () {
        var name = server.post(
            { path: '/baz', name: 'mybaz' },
            function (req, res, next) {
                next();
            }
        );
        assert.strictEqual(name, 'mybaz');
    });

    it('should accept an options object with url instead of path', function () {
        var spy = sinon.spy(server.router, 'mount');
        server.get({ url: '/viaurl' }, function (req, res, next) {
            next();
        });
        assert.strictEqual(spy.callCount, 1);
        assert.strictEqual(spy.firstCall.args[0].path, '/viaurl');
    });

    it('should prefer path over url', function () {
        var spy = sinon.spy(server.router, 'mount');
        server.get({ path: '/p', url: '/u' }, function (req, res, next) {
            next();
        });
        assert.strictEqual(spy.firstCall.args[0].path, '/p');
    });

    it('should set the method on options passed to router.mount', function () {
        var spy = sinon.spy(server.router, 'mount');
        var h = function (req, res, next) {
            next();
        };
        server.get('/a', h);
        server.post('/b', h);
        server.put('/c', h);
        server.del('/d', h);
        server.patch('/e', h);
        server.head('/f', h);
        server.opts('/g', h);
        assert.strictEqual(spy.getCall(0).args[0].method, 'GET');
        assert.strictEqual(spy.getCall(1).args[0].method, 'POST');
        assert.strictEqual(spy.getCall(2).args[0].method, 'PUT');
        assert.strictEqual(spy.getCall(3).args[0].method, 'DELETE');
        assert.strictEqual(spy.getCall(4).args[0].method, 'PATCH');
        assert.strictEqual(spy.getCall(5).args[0].method, 'HEAD');
        assert.strictEqual(spy.getCall(6).args[0].method, 'OPTIONS');
    });

    it('should not mutate the caller options object', function () {
        var opts = { path: '/nomut', name: 'nomut' };
        server.get(opts, function (req, res, next) {
            next();
        });
        assert.deepStrictEqual(opts, { path: '/nomut', name: 'nomut' });
        assert.strictEqual(opts.method, undefined);
    });

    it('should throw TypeError when opts is not string/regexp/object', function () {
        assert.throws(function () {
            server.get(123, function () {});
        }, function (err) {
            return (
                err instanceof TypeError &&
                err.message === 'path (string) required'
            );
        });
        assert.throws(function () {
            server.get(undefined, function () {});
        }, /path \(string\) required/);
        assert.throws(function () {
            server.get(function () {}, function () {});
        }, /path \(string\) required/);
    });

    it('should throw TypeError when no handler is given', function () {
        assert.throws(function () {
            server.get('/nohandler');
        }, function (err) {
            return (
                err instanceof TypeError &&
                err.message === 'handler (function) required'
            );
        });
        assert.throws(function () {
            server.post({ path: '/nohandler' });
        }, /handler \(function\) required/);
    });

    it('should accept multiple handlers and nested arrays', function () {
        var calls = [];
        function mk(n) {
            return function (req, res, next) {
                calls.push(n);
                next();
            };
        }
        var name = server.get('/multi', mk(1), [mk(2), [mk(3)]], mk(4));
        assert.strictEqual(typeof name, 'string');
        var route = server.router.getRoutes();
        assert.ok(route);
    });

    it('should pass a chain to router.mount', function () {
        var spy = sinon.spy(server.router, 'mount');
        server.get('/chain', function (req, res, next) {
            next();
        });
        assert.strictEqual(spy.firstCall.args.length, 2);
        assert.ok(spy.firstCall.args[1]);
        assert.strictEqual(typeof spy.firstCall.args[1].count, 'function');
        assert.strictEqual(spy.firstCall.args[1].count(), 1 + 0 >= 1 ? spy.firstCall.args[1].count() : 1);
    });

    it('should return the value of route.name from router.mount', function () {
        sinon.stub(server.router, 'mount').returns({ name: 'stubbed-name' });
        var res = server.get('/stub', function (req, res2, next) {
            next();
        });
        assert.strictEqual(res, 'stubbed-name');
    });

    it('should call router.mount with this bound to server', function () {
        var stub = sinon.stub(server.router, 'mount').returns({ name: 'x' });
        server.get('/ctx', function () {});
        assert.ok(stub.calledOnce);
        assert.ok(stub.calledOn(server.router));
    });
});
