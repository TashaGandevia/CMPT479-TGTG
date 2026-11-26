'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var zlib = require('zlib');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var dir;
    var content = 'hello static world';
    var gzContent;

    before(function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'file.txt'), content);
        fs.mkdirSync(path.join(dir, 'subdir'));
        gzContent = zlib.gzipSync(Buffer.from('compressed payload'));
        fs.writeFileSync(path.join(dir, 'zipped.txt'), 'plain version');
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), gzContent);
        fs.writeFileSync(path.join(dir, 'nogz.txt'), 'no gz here');
    });

    after(function () {
        [
            'file.txt',
            'zipped.txt',
            'zipped.txt.gz',
            'nogz.txt'
        ].forEach(function (f) {
            try {
                fs.unlinkSync(path.join(dir, f));
            } catch (e) {
                // ignore
            }
        });
        try {
            fs.rmdirSync(path.join(dir, 'subdir'));
        } catch (e) {
            // ignore
        }
        try {
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore
        }
    });

    function makeRes() {
        var chunks = [];
        var res = new stream.Writable({
            write: function (chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = {};
        res.statusCode = null;
        res.cacheArgs = null;
        res.chunks = chunks;
        res.set = function (k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.setHeader = res.set;
        res.getHeader = function (k) {
            return res.headers[k.toLowerCase()];
        };
        res.cache = function (o) {
            res.cacheArgs = o;
        };
        res.writeHead = function (code) {
            res.statusCode = code;
        };
        return res;
    }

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

    function run(opts, req, res, cb) {
        var options = { directory: dir };
        Object.keys(opts || {}).forEach(function (k) {
            options[k] = opts[k];
        });
        var serve = serveStatic(options);
        serve(req, res, function (arg) {
            cb(arg);
        });
    }

    it('serves an existing file with proper headers and body', function (done) {
        var res = makeRes();
        run({}, makeReq('/file.txt'), res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(
                Buffer.concat(res.chunks).toString(),
                content
            );
            assert.strictEqual(res.getHeader('Content-Length'), content.length);
            assert.strictEqual(res.getHeader('Content-Type'), 'text/plain');
            var st = fs.statSync(path.join(dir, 'file.txt'));
            assert.strictEqual(
                new Date(res.getHeader('Last-Modified')).getTime(),
                st.mtime.getTime()
            );
            assert.deepStrictEqual(res.cacheArgs, { maxAge: 3600 });
            done();
        });
    });

    it('uses a custom maxAge, including 0', function (done) {
        var res = makeRes();
        run({ maxAge: 0 }, makeReq('/file.txt'), res, function (arg) {
            assert.strictEqual(arg, false);
            assert.deepStrictEqual(res.cacheArgs, { maxAge: 0 });
            done();
        });
    });

    it('appends charset to Content-Type when charSet is set', function (done) {
        var res = makeRes();
        run({ charSet: 'utf-8' }, makeReq('/file.txt'), res, function () {
            assert.strictEqual(
                res.getHeader('Content-Type'),
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets ETag when an etag function is provided', function (done) {
        var res = makeRes();
        var seen = [];
        var etag = function (stats, o) {
            seen.push([stats, o]);
            return '"abc-' + stats.size + '"';
        };
        run({ etag: etag }, makeReq('/file.txt'), res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(
                res.getHeader('ETag'),
                '"abc-' + content.length + '"'
            );
            assert.strictEqual(seen.length, 1);
            assert.strictEqual(typeof seen[0][0].isFile, 'function');
            done();
        });
    });

    it('does not set ETag when no etag option is given', function (done) {
        var res = makeRes();
        run({}, makeReq('/file.txt'), res, function () {
            assert.strictEqual(res.getHeader('ETag'), undefined);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the file is missing', function (done) {
        var res = makeRes();
        run({}, makeReq('/missing.txt'), res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('passes a ResourceNotFoundError when the path is a directory', function (done) {
        var res = makeRes();
        run({}, makeReq('/subdir'), res, function (err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
            done();
        });
    });

    it('calls next(false) without serving when the connection is closed', function (done) {
        var res = makeRes();
        var req = makeReq('/file.txt', {
            connectionState: function () {
                return 'close';
            }
        });
        run({}, req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, null);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('still serves when connectionState reports not closed', function (done) {
        var res = makeRes();
        var req = makeReq('/file.txt', {
            connectionState: function () {
                return 'open';
            }
        });
        run({}, req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is accepted', function (done) {
        var res = makeRes();
        var handled = 0;
        res.handledGzip = function () {
            handled++;
        };
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function (enc) {
                return enc === 'gzip';
            }
        });
        run({ gzip: true }, req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(handled, 1);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.getHeader('Content-Encoding'), 'gzip');
            assert.strictEqual(res.getHeader('Content-Length'), gzContent.length);
            assert.strictEqual(res.getHeader('Content-Type'), 'text/plain');
            assert.ok(Buffer.concat(res.chunks).equals(gzContent));
            done();
        });
    });

    it('serves gzip without error when res.handledGzip is not defined', function (done) {
        var res = makeRes();
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        run({ gzip: true }, req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            done();
        });
    });

    it('falls back to the plain file and skips handledGzip when no .gz exists', function (done) {
        var res = makeRes();
        var handled = 0;
        res.handledGzip = function () {
            handled++;
        };
        var req = makeReq('/nogz.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        run({ gzip: true }, req, res, function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(handled, 0);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(
                Buffer.concat(res.chunks).toString(),
                'no gz here'
            );
            assert.strictEqual(res.getHeader('Content-Encoding'), undefined);
            done();
        });
    });

    it('does not call handledGzip for non-gzip serving', function (done) {
        var res = makeRes();
        var handled = 0;
        res.handledGzip = function () {
            handled++;
        };
        run({}, makeReq('/file.txt'), res, function () {
            assert.strictEqual(handled, 0);
            done();
        });
    });
});
