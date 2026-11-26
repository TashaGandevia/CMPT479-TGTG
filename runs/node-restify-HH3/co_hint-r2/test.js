'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('static plugin: serveFileFromStats (via serveStatic)', function () {
    var dir;
    var content = 'hello static world';
    var gzContent = 'GZIPPED-CONTENT-LONGER';

    before(function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'foo.txt'), content);
        fs.writeFileSync(path.join(dir, 'foo.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function () {
        [
            path.join(dir, 'foo.txt'),
            path.join(dir, 'foo.txt.gz')
        ].forEach(function (f) {
            try {
                fs.unlinkSync(f);
            } catch (e) {
                /* ignore */
            }
        });
        try {
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            /* ignore */
        }
    });

    function makeReq(urlPath, extra) {
        var req = {
            method: 'GET',
            path: function () {
                return urlPath;
            },
            acceptsEncoding: function () {
                return false;
            }
        };
        Object.keys(extra || {}).forEach(function (k) {
            req[k] = extra[k];
        });
        return req;
    }

    function makeRes() {
        var chunks = [];
        var res = new stream.Writable({
            write: function (chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = {};
        res.chunks = chunks;
        res.body = function () {
            return Buffer.concat(chunks).toString();
        };
        res.cache = sinon.spy();
        res.set = sinon.spy(function (k, v) {
            res.headers[k.toLowerCase()] = v;
        });
        res.setHeader = sinon.spy(function (k, v) {
            res.headers[k.toLowerCase()] = v;
        });
        res.getHeader = function (k) {
            return res.headers[k.toLowerCase()];
        };
        res.writeHead = sinon.spy();
        return res;
    }

    it('serves an existing file with 200, headers and body', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/foo.txt');
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.writeHead.firstCall.args[0], 200);
            assert.strictEqual(res.body(), content);
            assert.strictEqual(
                res.headers['content-length'],
                Buffer.byteLength(content)
            );
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.ok(res.headers['last-modified'] instanceof Date);
            done();
        });
    });

    it('uses default maxAge of 3600 when not specified', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses provided maxAge', function (done) {
        var serve = serveStatic({ directory: dir, maxAge: 10 });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 10
            });
            done();
        });
    });

    it('respects maxAge of 0 (not replaced by default)', function (done) {
        var serve = serveStatic({ directory: dir, maxAge: 0 });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('appends charset to Content-Type when charSet set', function (done) {
        var serve = serveStatic({ directory: dir, charSet: 'utf-8' });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('does not append charset when charSet not set', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.strictEqual(res.setHeader.called, false);
            done();
        });
    });

    it('sets ETag from opts.etag when provided', function (done) {
        var etag = sinon.spy(function (stats) {
            return 'etag-' + stats.size;
        });
        var serve = serveStatic({ directory: dir, etag: etag });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.ok(etag.calledOnce);
            assert.ok(typeof etag.firstCall.args[0].isFile === 'function');
            assert.strictEqual(
                res.headers.etag,
                'etag-' + Buffer.byteLength(content)
            );
            done();
        });
    });

    it('does not set ETag when opts.etag is absent', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/foo.txt'), res, function () {
            assert.strictEqual(res.headers.etag, undefined);
            done();
        });
    });

    it('calls next with a 404 error when file does not exist', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/missing.txt'), res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(err.name, 'ResourceNotFoundError');
            assert.strictEqual(res.writeHead.called, false);
            assert.strictEqual(res.cache.called, false);
            done();
        });
    });

    it('calls next with a 404 error when path is a directory', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/subdir'), res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('calls next(false) without serving if connection is closed', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/foo.txt', {
            connectionState: function () {
                return 'close';
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.writeHead.called, false);
            assert.strictEqual(res.cache.called, false);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('does not bail when connectionState is not "close"', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/foo.txt', {
            connectionState: function () {
                return 'open';
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.body(), content);
            done();
        });
    });

    it('serves the .gz file when gzip enabled and accepted', function (done) {
        var serve = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/foo.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(res.body(), gzContent);
            assert.strictEqual(
                res.headers['content-length'],
                Buffer.byteLength(gzContent)
            );
            // content type is based on the original file, not .gz
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            done();
        });
    });

    it('serves gzip without error when res.handledGzip is missing', function (done) {
        var serve = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/foo.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.body(), gzContent);
            done();
        });
    });

    it('serves the plain file and skips handledGzip when gzip not accepted', function (done) {
        var serve = serveStatic({ directory: dir, gzip: true });
        var req = makeReq('/foo.txt'); // acceptsEncoding -> false
        var res = makeRes();
        res.handledGzip = sinon.spy();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(res.body(), content);
            done();
        });
    });
});
