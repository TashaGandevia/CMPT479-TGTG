var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var PassThrough = require('stream').PassThrough;
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('static plugin: serveFileFromStats (via serveStatic)', function() {
    var dir;
    var content = 'hello static world';
    var gzContent = 'pretend-gzip-bytes';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'hello.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'sub'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(dir, 'hello.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt.gz'));
            fs.rmdirSync(path.join(dir, 'sub'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(p, extra) {
        var req = {
            method: 'GET',
            path: function() {
                return p;
            },
            acceptsEncoding: function() {
                return false;
            }
        };
        Object.keys(extra || {}).forEach(function(k) {
            req[k] = extra[k];
        });
        return req;
    }

    function makeRes() {
        var res = new PassThrough();
        var headers = {};
        res.body = '';
        res.headers = headers;
        res.on('data', function(chunk) {
            res.body += chunk.toString();
        });
        res.cache = sinon.spy();
        res.set = function(k, v) {
            headers[k.toLowerCase()] = v;
        };
        res.setHeader = function(k, v) {
            headers[k.toLowerCase()] = v;
        };
        res.getHeader = function(k) {
            return headers[k.toLowerCase()];
        };
        res.writeHead = sinon.spy(function(code) {
            res.statusCode = code;
        });
        return res;
    }

    it('calls next(false) when the connection is closed', function(done) {
        var handler = serveStatic({ directory: dir });
        var req = makeReq('/hello.txt', {
            connectionState: function() {
                return 'close';
            }
        });
        var res = makeRes();
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.cache.notCalled);
            assert.ok(res.writeHead.notCalled);
            done();
        });
    });

    it('returns a 404 error when the file does not exist', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();
        handler(makeReq('/missing.txt'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.ok(res.writeHead.notCalled);
            done();
        });
    });

    it('returns a 404 error when the path is not a file', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();
        handler(makeReq('/sub'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.ok(res.writeHead.notCalled);
            done();
        });
    });

    it('serves a file with default headers and maxAge 3600', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();
        handler(makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            assert.strictEqual(res.headers['content-length'], content.length);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.ok(res.headers['last-modified'] instanceof Date);
            assert.ok(res.writeHead.calledOnceWith(200));
            assert.strictEqual(res.headers.etag, undefined);
            // allow data events to flush
            setImmediate(function() {
                assert.strictEqual(res.body, content);
                done();
            });
        });
    });

    it('respects a custom maxAge, including 0', function(done) {
        var handler = serveStatic({ directory: dir, maxAge: 0 });
        var res = makeRes();
        handler(makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 0 });
            done();
        });
    });

    it('appends charset to Content-Type when charSet is set', function(done) {
        var handler = serveStatic({ directory: dir, charSet: 'utf-8' });
        var res = makeRes();
        handler(makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets the ETag header from opts.etag', function(done) {
        var etag = sinon.spy(function() {
            return '"abc123"';
        });
        var handler = serveStatic({ directory: dir, etag: etag });
        var res = makeRes();
        handler(makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(etag.called);
            assert.strictEqual(res.headers.etag, '"abc123"');
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is used', function(done) {
        var handler = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(
                res.headers['content-length'],
                gzContent.length
            );
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.ok(res.writeHead.calledOnceWith(200));
            setImmediate(function() {
                assert.strictEqual(res.body, gzContent);
                done();
            });
        });
    });

    it('serves the plain file when gzip enabled but no .gz exists', function(done) {
        var handler = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/hello.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.notCalled);
            assert.strictEqual(res.headers['content-length'], content.length);
            done();
        });
    });
});
