'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var zlib = require('zlib');
var Writable = require('stream').Writable;
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var dir;
    var content = 'hello world';
    var gzContent = zlib.gzipSync('hello world');

    before(function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'file.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt'), 'plain version');
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'sub'));
    });

    after(function () {
        [
            path.join(dir, 'file.txt'),
            path.join(dir, 'zipped.txt'),
            path.join(dir, 'zipped.txt.gz')
        ].forEach(function (f) {
            try {
                fs.unlinkSync(f);
            } catch (e) {
                // ignore
            }
        });
        try {
            fs.rmdirSync(path.join(dir, 'sub'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore
        }
    });

    function makeReq(urlPath, extra) {
        var req = {
            method: 'GET',
            path: function () {
                return urlPath;
            },
            acceptsEncoding: function () {
                return true;
            }
        };
        Object.keys(extra || {}).forEach(function (k) {
            req[k] = extra[k];
        });
        return req;
    }

    function makeRes() {
        var chunks = [];
        var res = new Writable({
            write: function (chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = {};
        res.chunks = chunks;
        res.body = function () {
            return Buffer.concat(chunks);
        };
        res.cache = sinon.spy();
        res.set = function (k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.setHeader = res.set;
        res.getHeader = function (k) {
            return res.headers[k.toLowerCase()];
        };
        res.writeHead = sinon.spy();
        res.handledGzip = sinon.spy();
        return res;
    }

    it('calls next(false) without serving when connection is closed', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/file.txt', {
            connectionState: function () {
                return 'close';
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.cache.called, false);
            assert.strictEqual(res.writeHead.called, false);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('serves the file when connectionState is not close', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/file.txt', {
            connectionState: function () {
                return 'open';
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.body().toString(), content);
            done();
        });
    });

    it('returns a 404 ResourceNotFoundError when the file does not exist', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/missing.txt');
        var res = makeRes();

        serve(req, res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'ResourceNotFoundError');
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('returns a 404 when the path is a directory', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/sub');
        var res = makeRes();

        serve(req, res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'ResourceNotFoundError');
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('serves an existing file with the proper headers and body', function (done) {
        var serve = serveStatic({ directory: dir });
        var req = makeReq('/file.txt');
        var res = makeRes();
        var stats = fs.statSync(path.join(dir, 'file.txt'));

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.body().toString(), content);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.writeHead.firstCall.args[0], 200);
            assert.strictEqual(res.headers['content-length'], stats.size);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.strictEqual(
                res.headers['last-modified'].getTime(),
                stats.mtime.getTime()
            );
            assert.strictEqual(res.handledGzip.called, false);
            done();
        });
    });

    it('uses a default maxAge of 3600', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function () {
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses a custom maxAge, including 0', function (done) {
        var serve = serveStatic({ directory: dir, maxAge: 0 });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function () {
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('appends the charSet to Content-Type when configured', function (done) {
        var serve = serveStatic({ directory: dir, charSet: 'utf-8' });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function () {
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets the ETag header when an etag function is provided', function (done) {
        var etag = sinon.stub().returns('"abc123"');
        var serve = serveStatic({ directory: dir, etag: etag });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function () {
            assert.ok(etag.calledOnce);
            assert.strictEqual(etag.firstCall.args[0].size, content.length);
            assert.strictEqual(res.headers.etag, '"abc123"');
            done();
        });
    });

    it('does not set an ETag when no etag option is given', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function () {
            assert.strictEqual(res.headers.etag, undefined);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is available', function (done) {
        var serve = serveStatic({ directory: dir, gzip: true });
        var res = makeRes();

        serve(makeReq('/zipped.txt'), res, function (arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(res.headers['content-encoding'], 'gzip');
            assert.ok(res.body().equals(gzContent));
            assert.strictEqual(res.headers['content-length'], gzContent.length);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            done();
        });
    });

    it('falls back to the plain file when no .gz exists', function (done) {
        var serve = serveStatic({ directory: dir, gzip: true });
        var res = makeRes();

        serve(makeReq('/file.txt'), res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(res.body().toString(), content);
            done();
        });
    });

    it('does not serve gzip when gzip option is off', function (done) {
        var serve = serveStatic({ directory: dir });
        var res = makeRes();

        serve(makeReq('/zipped.txt'), res, function () {
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(res.body().toString(), 'plain version');
            done();
        });
    });
});
