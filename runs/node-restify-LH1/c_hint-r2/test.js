'use strict';

var assert = require('assert');
var restify = require('../lib/index.js');

describe('serverMethodFactory (via server route methods)', function () {
    var server;

    beforeEach(function () {
        server = restify.createServer({ log: silentLogger() });
    });

    function silentLogger() {
        var noop = function () {};
        var l = {
            trace: noop,
            debug: noop,
            info: noop,
            warn: noop,
            error: noop,
            fatal: noop,
            child: function () {
                return l;
            },
            level: noop,
            levels: noop
        };
        return l;
    }

    function handler(req, res, next) {
        next();
    }

    it('returns a route name when given a string path and handler', function () {
        var name = server.get('/foo', handler);
        assert.strictEqual(typeof name, 'string');
        assert.ok(name.length > 0);
    });

    it('returns a route name that includes the method for string path', function () {
        var name = server.post('/bar', handler);
        assert.strictEqual(typeof name, 'string');
        assert.ok(/post/i.test(name));
    });

    it('accepts a RegExp path', function () {
        var name = server.get(/^\/regex\/\d+$/, handler);
        assert.strictEqual(typeof name, 'string');
        assert.ok(name.length > 0);
    });

    it('accepts an options object with path', function () {
        var name = server.get({ path: '/objpath' }, handler);
        assert.strictEqual(typeof name, 'string');
    });

    it('accepts an options object with url fallback', function () {
        var name = server.get({ url: '/objurl' }, handler);
        assert.strictEqual(typeof name, 'string');
        assert.ok(/objurl/.test(name));
    });

    it('prefers path over url when both provided', function () {
        var name = server.get({ path: '/pathwins', url: '/urlloses' }, handler);
        assert.ok(/pathwins/.test(name));
        assert.ok(!/urlloses/.test(name));
    });

    it('uses custom name from options', function () {
        var name = server.get({ path: '/named', name: 'mycustomname' }, handler);
        assert.strictEqual(name, 'mycustomname');
    });

    it('does not mutate the passed options object', function () {
        var opts = { path: '/nomutate', name: 'nomutate' };
        server.get(opts, handler);
        assert.strictEqual(opts.method, undefined);
        assert.strictEqual(opts.path, '/nomutate');
        assert.deepStrictEqual(Object.keys(opts).sort(), ['name', 'path']);
    });

    it('overrides a method specified in opts', function () {
        var opts = { path: '/override', name: 'ovr', method: 'DELETE' };
        server.get(opts, handler);
        var routes = server.router.getRoutes();
        var found = routes.GET || routes.get;
        assert.ok(found);
        assert.ok(!routes.DELETE);
    });

    it('throws TypeError when opts is undefined', function () {
        assert.throws(function () {
            server.get();
        }, function (err) {
            return err instanceof TypeError &&
                /path \(string\) required/.test(err.message);
        });
    });

    it('throws TypeError when opts is a number', function () {
        assert.throws(function () {
            server.get(123, handler);
        }, function (err) {
            return err instanceof TypeError &&
                /path \(string\) required/.test(err.message);
        });
    });

    it('throws TypeError when opts is a function', function () {
        assert.throws(function () {
            server.get(handler);
        }, function (err) {
            return err instanceof TypeError &&
                /path \(string\) required/.test(err.message);
        });
    });

    it('throws TypeError when handler is missing (string path)', function () {
        assert.throws(function () {
            server.get('/nohandler');
        }, function (err) {
            return err instanceof TypeError &&
                /handler \(function\) required/.test(err.message);
        });
    });

    it('throws TypeError when handler is missing (object opts)', function () {
        assert.throws(function () {
            server.post({ path: '/nohandler' });
        }, function (err) {
            return err instanceof TypeError &&
                /handler \(function\) required/.test(err.message);
        });
    });

    it('accepts multiple handlers', function () {
        var name = server.get('/multi', handler, handler, handler);
        assert.strictEqual(typeof name, 'string');
    });

    it('accepts nested arrays of handlers', function () {
        var name = server.get('/nested', [handler, [handler]], handler);
        assert.strictEqual(typeof name, 'string');
    });

    it('registers routes for different methods', function () {
        server.get('/m', handler);
        server.post('/m', handler);
        server.put('/m', handler);
        server.del('/m', handler);
        server.patch('/m', handler);
        server.head('/m', handler);
        server.opts('/m', handler);
        var routes = server.router.getRoutes();
        assert.ok(Object.keys(routes).length >= 7);
    });

    it('actually serves a request through the mounted handler', function (done) {
        server.get('/hello', function (req, res, next) {
            res.send(200, 'hi');
            next();
        });
        server.listen(0, '127.0.0.1', function () {
            var port = server.address().port;
            require('http').get(
                { host: '127.0.0.1', port: port, path: '/hello' },
                function (res) {
                    var body = '';
                    res.on('data', function (c) {
                        body += c;
                    });
                    res.on('end', function () {
                        assert.strictEqual(res.statusCode, 200);
                        assert.strictEqual(body, '"hi"');
                        server.close(done);
                    });
                }
            );
        });
    });
});
