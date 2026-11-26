'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var zlib = require('zlib');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function() {
    var dir;
    var content = 'hello static world';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'hello.txt'), content);
        fs.writeFileSync(
            path.join(dir, 'hello.txt.gz'),
            zlib.gzipSync(Buffer.from(content))
        );
        fs.mkdirSync(path.join(dir, 'sub'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(dir, 'hello.txt'));
            fs.unlinkSync(path.join(dir, 'hello.txt.gz'));
            fs.rmdirSync(path.join(dir, 'sub'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(urlPath, extra) {
        var req = {
            method: 'GET',
            url: urlPath,
            path: function() {
                return urlPath;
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
        var chunks = [];
        var res = new stream.Writable({
            write: function(chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = {};
        res.statusCode = null;
        res.cache = sinon.spy();
        res.set = function(k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.setHeader = function(k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.getHeader = function(k) {
            return res.headers[k.toLowerCase()];
        };
        res.writeHead = function(code) {
            res.statusCode = code;
        };
        res.body = function() {
            return Buffer.concat(chunks);
        };
        return res;
    }

    it('serves an existing file with proper headers', function(done) {
        var req = makeReq('/hello.txt');
        var res = makeRes();
        var handler = serveStatic({ directory: dir, file: 'hello.txt' });
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body().toString(), content);
            assert.strictEqual(
                res.headers['content-length'],
                Buffer.byteLength(content)
            );
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.ok(res.headers['last-modified']);
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses custom maxAge, including 0', function(done) {
        var req = makeReq('/hello.txt');
        var res = makeRes();
        var handler = serveStatic({
            directory: dir,
            file: 'hello.txt',
            maxAge: 0
        });
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('appends charset when configured', function(done) {
        var req = makeReq('/hello.txt');
        var res = makeRes();
        var handler = serveStatic({
            directory: dir,
            file: 'hello.txt',
            charSet: 'utf-8'
        });
        handler(req, res, function() {
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets ETag when etag option is provided', function(done) {
        var req = makeReq('/hello.txt');
        var res = makeRes();
        var etag = sinon.stub().returns('"abc"');
        var handler = serveStatic({
            directory: dir,
            file: 'hello.txt',
            etag: etag
        });
        handler(req, res, function() {
            assert.ok(etag.calledOnce);
            assert.strictEqual(res.headers.etag, '"abc"');
            assert.strictEqual(
                etag.firstCall.args[0].size,
                Buffer.byteLength(content)
            );
            done();
        });
    });

    it('returns a 404 error when the file does not exist', function(done) {
        var req = makeReq('/missing.txt');
        var res = makeRes();
        var handler = serveStatic({ directory: dir, file: 'missing.txt' });
        handler(req, res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
            done();
        });
    });

    it('returns a 404 error when the target is a directory', function(done) {
        var req = makeReq('/sub');
        var res = makeRes();
        var handler = serveStatic({ directory: dir, file: 'sub' });
        handler(req, res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
            done();
        });
    });

    it('calls next(false) if the connection is closed', function(done) {
        var req = makeReq('/hello.txt', {
            connectionState: function() {
                return 'close';
            }
        });
        var res = makeRes();
        var handler = serveStatic({ directory: dir, file: 'hello.txt' });
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, null);
            assert.strictEqual(res.body().length, 0);
            done();
        });
    });

    it('serves file when connectionState is not closed', function(done) {
        var req = makeReq('/hello.txt', {
            connectionState: function() {
                return 'open';
            }
        });
        var res = makeRes();
        var handler = serveStatic({ directory: dir, file: 'hello.txt' });
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body().toString(), content);
            done();
        });
    });

    it('serves the gzipped file and calls handledGzip', function(done) {
        var gzSize = fs.statSync(path.join(dir, 'hello.txt.gz')).size;
        var req = makeReq('/hello.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        var handler = serveStatic({
            directory: dir,
            file: 'hello.txt',
            gzip: true
        });
        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(res.headers['content-encoding'], 'gzip');
            assert.strictEqual(res.headers['content-length'], gzSize);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(
                zlib.gunzipSync(res.body()).toString(),
                content
            );
            done();
        });
    });
});
