'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('static plugin - serveFileFromStats', function() {
    var dir;
    var content = 'hello static world';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'file.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt'), 'plain version');
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), 'gzipbytes');
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(dir, 'file.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt.gz'));
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(urlPath, extra) {
        var req = {
            method: 'GET',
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
        res.chunks = chunks;
        res.cache = sinon.spy();
        res.set = function(k, v) {
            res.headers[k] = v;
        };
        res.setHeader = function(k, v) {
            res.headers[k] = v;
        };
        res.getHeader = function(k) {
            return res.headers[k];
        };
        res.writeHead = function(code) {
            res.statusCode = code;
        };
        res.body = function() {
            return Buffer.concat(chunks).toString();
        };
        return res;
    }

    it('serves an existing file with correct headers and body', function(done) {
        var handler = serveStatic({ directory: dir });
        var req = makeReq('/file.txt');
        var res = makeRes();
        var stats = fs.statSync(path.join(dir, 'file.txt'));

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body(), content);
            assert.strictEqual(res.headers['Content-Length'], stats.size);
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            assert.deepStrictEqual(res.headers['Last-Modified'], stats.mtime);
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses custom maxAge, including 0', function(done) {
        var handler = serveStatic({ directory: dir, maxAge: 0 });
        var res = makeRes();

        handler(makeReq('/file.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('appends charset to Content-Type when charSet is set', function(done) {
        var handler = serveStatic({ directory: dir, charSet: 'utf-8' });
        var res = makeRes();

        handler(makeReq('/file.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(
                res.headers['Content-Type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets ETag when opts.etag is provided', function(done) {
        var etag = sinon.stub().returns('"abc123"');
        var handler = serveStatic({ directory: dir });
        // etag is not validated by assert in all versions; pass via options
        handler = serveStatic({ directory: dir, etag: etag });
        var res = makeRes();

        handler(makeReq('/file.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.headers.ETag, '"abc123"');
            assert.ok(etag.calledOnce);
            assert.ok(typeof etag.firstCall.args[0].isFile === 'function');
            done();
        });
    });

    it('does not set ETag when opts.etag is absent', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();

        handler(makeReq('/file.txt'), res, function() {
            assert.ok(!('ETag' in res.headers));
            done();
        });
    });

    it('calls next(false) without serving when connection is closed', function(done) {
        var handler = serveStatic({ directory: dir });
        var req = makeReq('/file.txt', {
            connectionState: function() {
                return 'close';
            }
        });
        var res = makeRes();

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, null);
            assert.ok(res.cache.notCalled);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('serves normally when connectionState is not "close"', function(done) {
        var handler = serveStatic({ directory: dir });
        var req = makeReq('/file.txt', {
            connectionState: function() {
                return 'open';
            }
        });
        var res = makeRes();

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body(), content);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the file does not exist', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();

        handler(makeReq('/missing.txt'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(err.body.code, 'ResourceNotFound');
            assert.strictEqual(res.statusCode, null);
            assert.ok(res.cache.notCalled);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the path is a directory', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();

        handler(makeReq('/subdir'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
            assert.ok(res.cache.notCalled);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is enabled', function(done) {
        var handler = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        var gzStats = fs.statSync(path.join(dir, 'zipped.txt.gz'));

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body(), 'gzipbytes');
            assert.strictEqual(res.headers['Content-Length'], gzStats.size);
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            assert.strictEqual(res.headers['Content-Encoding'], 'gzip');
            done();
        });
    });

    it('serves gzip file even if res.handledGzip is not defined', function(done) {
        var handler = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.body(), 'gzipbytes');
            done();
        });
    });

    it('falls back to the plain file when no .gz exists', function(done) {
        var handler = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/file.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        handler(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.notCalled);
            assert.strictEqual(res.body(), content);
            assert.ok(!('Content-Encoding' in res.headers));
            done();
        });
    });

    it('does not call handledGzip for non-gzip serving', function(done) {
        var handler = serveStatic({ directory: dir });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        handler(makeReq('/file.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.notCalled);
            done();
        });
    });
});
