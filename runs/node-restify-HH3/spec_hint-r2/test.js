var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var zlib = require('zlib');
var stream = require('stream');
var sinon = require('sinon');
var errors = require('restify-errors');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var tmpDir;
    var htmlContent = '<html><body>hello</body></html>';
    var htmlPath;

    before(function () {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        htmlPath = path.join(tmpDir, 'index.html');
        fs.writeFileSync(htmlPath, htmlContent);
        fs.writeFileSync(path.join(tmpDir, 'plain.txt'), 'plain text');
        fs.mkdirSync(path.join(tmpDir, 'subdir'));
        // gzip variant
        fs.writeFileSync(
            path.join(tmpDir, 'zipped.html.gz'),
            zlib.gzipSync(Buffer.from('zipped content'))
        );
        fs.writeFileSync(path.join(tmpDir, 'zipped.html'), 'zipped content');
    });

    after(function () {
        try {
            fs.readdirSync(tmpDir).forEach(function (f) {
                var p = path.join(tmpDir, f);
                if (fs.statSync(p).isDirectory()) {
                    fs.rmdirSync(p);
                } else {
                    fs.unlinkSync(p);
                }
            });
            fs.rmdirSync(tmpDir);
        } catch (e) {
            // ignore cleanup errors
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
        var res = new stream.PassThrough();
        res.headers = {};
        res.chunks = [];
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
        res.on('data', function (c) {
            res.chunks.push(c);
        });
        return res;
    }

    it('calls next(false) without touching res if connection is closed', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var req = makeReq('/index.html', {
            connectionState: function () {
                return 'close';
            }
        });
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.writeHead.called, false);
            assert.strictEqual(res.set.called, false);
            assert.strictEqual(res.cache.called, false);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the file does not exist', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var req = makeReq('/does-not-exist.html');
        var res = makeRes();

        serve(req, res, function (err) {
            assert.ok(err instanceof Error);
            assert.ok(err instanceof errors.ResourceNotFoundError);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the path is a directory', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var req = makeReq('/subdir');
        var res = makeRes();

        serve(req, res, function (err) {
            assert.ok(err instanceof errors.ResourceNotFoundError);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('serves an existing file with proper headers and status 200', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var req = makeReq('/index.html');
        var res = makeRes();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            setImmediate(function () {
                var stats = fs.statSync(htmlPath);
                assert.ok(res.writeHead.calledOnce);
                assert.strictEqual(res.writeHead.firstCall.args[0], 200);
                assert.strictEqual(res.headers['content-length'], stats.size);
                assert.strictEqual(res.headers['content-type'], 'text/html');
                assert.strictEqual(
                    res.headers['last-modified'].getTime(),
                    stats.mtime.getTime()
                );
                assert.strictEqual(
                    Buffer.concat(res.chunks).toString(),
                    htmlContent
                );
                done();
            });
        });
    });

    it('uses default maxAge of 3600', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var res = makeRes();

        serve(makeReq('/index.html'), res, function () {
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses custom maxAge, including 0', function (done) {
        var serve = serveStatic({ directory: tmpDir, maxAge: 0 });
        var res = makeRes();

        serve(makeReq('/index.html'), res, function () {
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('appends charset to Content-Type when charSet option is set', function (done) {
        var serve = serveStatic({ directory: tmpDir, charSet: 'utf-8' });
        var res = makeRes();

        serve(makeReq('/plain.txt'), res, function () {
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
            assert.ok(res.setHeader.calledWith('Content-Type'));
            done();
        });
    });

    it('does not set charset when charSet option is absent', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var res = makeRes();

        serve(makeReq('/plain.txt'), res, function () {
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.strictEqual(res.setHeader.called, false);
            done();
        });
    });

    it('sets ETag header when etag option is provided', function (done) {
        var etag = sinon.spy(function (stats) {
            return '"size-' + stats.size + '"';
        });
        var serve = serveStatic({ directory: tmpDir, etag: etag });
        var res = makeRes();

        serve(makeReq('/plain.txt'), res, function () {
            assert.ok(etag.calledOnce);
            assert.strictEqual(
                res.headers.etag,
                '"size-' + 'plain text'.length + '"'
            );
            done();
        });
    });

    it('does not set ETag header when etag option is absent', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var res = makeRes();

        serve(makeReq('/plain.txt'), res, function () {
            assert.strictEqual(res.headers.etag, undefined);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is accepted', function (done) {
        var serve = serveStatic({ directory: tmpDir, gzip: true });
        var req = makeReq('/zipped.html', {
            acceptsEncoding: function (enc) {
                return enc === 'gzip';
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            setImmediate(function () {
                var gzStats = fs.statSync(path.join(tmpDir, 'zipped.html.gz'));
                assert.ok(res.handledGzip.calledOnce);
                assert.strictEqual(res.headers['content-encoding'], 'gzip');
                assert.strictEqual(
                    res.headers['content-length'],
                    gzStats.size
                );
                // content type derives from the non-gz file name
                assert.strictEqual(res.headers['content-type'], 'text/html');
                var body = zlib.gunzipSync(Buffer.concat(res.chunks));
                assert.strictEqual(body.toString(), 'zipped content');
                done();
            });
        });
    });

    it('does not call handledGzip when serving a non-gzip file', function (done) {
        var serve = serveStatic({ directory: tmpDir });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        serve(makeReq('/index.html'), res, function () {
            assert.strictEqual(res.handledGzip.called, false);
            done();
        });
    });

    it('falls back to the normal file when gzip is enabled but no .gz exists', function (done) {
        var serve = serveStatic({ directory: tmpDir, gzip: true });
        var req = makeReq('/plain.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();

        serve(req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(res.headers['content-encoding'], undefined);
            assert.strictEqual(res.headers['content-length'], 10);
            done();
        });
    });

    it('opens the file with fs.createReadStream', function (done) {
        var spy = sinon.spy(fs, 'createReadStream');
        var serve = serveStatic({ directory: tmpDir });
        var res = makeRes();

        serve(makeReq('/plain.txt'), res, function () {
            var called = spy.calledWith(path.join(tmpDir, 'plain.txt'));
            spy.restore();
            assert.ok(called);
            done();
        });
    });
});
