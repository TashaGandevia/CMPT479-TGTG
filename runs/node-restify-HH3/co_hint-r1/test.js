'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var errors = require('restify-errors');
var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var dir;
    var content = 'hello static world';
    var gzContent = Buffer.from([0x1f, 0x8b, 0x08, 0x00, 0x01, 0x02, 0x03]);

    before(function () {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'hello.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt'), 'plain version');
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function () {
        try {
            fs.unlinkSync(path.join(dir, 'hello.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt'));
            fs.unlinkSync(path.join(dir, 'zipped.txt.gz'));
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(urlPath, overrides) {
        var req = {
            method: 'GET',
            path: function () {
                return urlPath;
            },
            acceptsEncoding: function () {
                return false;
            }
        };
        Object.keys(overrides || {}).forEach(function (k) {
            req[k] = overrides[k];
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
        res.statusCode = null;
        res.cacheArgs = null;
        res.gzipHandled = 0;
        res.body = function () {
            return Buffer.concat(chunks);
        };
        res.cache = function (o) {
            res.cacheArgs = o;
        };
        res.set = function (k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.setHeader = function (k, v) {
            res.headers[k.toLowerCase()] = v;
        };
        res.getHeader = function (k) {
            return res.headers[k.toLowerCase()];
        };
        res.writeHead = function (code) {
            res.statusCode = code;
        };
        return res;
    }

    function run(opts, req, res) {
        return new Promise(function (resolve) {
            var serve = serveStatic(opts);
            serve(req, res, function (arg) {
                resolve(arg);
            });
        });
    }

    it('calls next(false) without serving when connection is closed', function () {
        var req = makeReq('/hello.txt', {
            connectionState: function () {
                return 'close';
            }
        });
        var res = makeRes();
        return run({ directory: dir }, req, res).then(function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, null);
            assert.strictEqual(res.body().length, 0);
        });
    });

    it('serves normally when connectionState is not "close"', function () {
        var req = makeReq('/hello.txt', {
            connectionState: function () {
                return 'open';
            }
        });
        var res = makeRes();
        return run({ directory: dir }, req, res).then(function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body().toString(), content);
        });
    });

    it('passes ResourceNotFoundError when file does not exist', function () {
        var req = makeReq('/missing.txt');
        var res = makeRes();
        return run({ directory: dir }, req, res).then(function (err) {
            assert.ok(err instanceof errors.ResourceNotFoundError);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
        });
    });

    it('passes ResourceNotFoundError when path is a directory', function () {
        var req = makeReq('/subdir');
        var res = makeRes();
        return run({ directory: dir }, req, res).then(function (err) {
            assert.ok(err instanceof errors.ResourceNotFoundError);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCode, null);
        });
    });

    it('serves an existing file with proper headers and body', function () {
        var req = makeReq('/hello.txt');
        var res = makeRes();
        var stats = fs.statSync(path.join(dir, 'hello.txt'));
        return run({ directory: dir }, req, res).then(function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body().toString(), content);
            assert.strictEqual(res.headers['content-length'], stats.size);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.strictEqual(
                res.headers['last-modified'].getTime(),
                stats.mtime.getTime()
            );
            assert.deepStrictEqual(res.cacheArgs, { maxAge: 3600 });
        });
    });

    it('uses custom maxAge, including 0', function () {
        var res = makeRes();
        return run({ directory: dir, maxAge: 0 }, makeReq('/hello.txt'), res)
            .then(function () {
                assert.deepStrictEqual(res.cacheArgs, { maxAge: 0 });
                var res2 = makeRes();
                return run(
                    { directory: dir, maxAge: 120 },
                    makeReq('/hello.txt'),
                    res2
                ).then(function () {
                    assert.deepStrictEqual(res2.cacheArgs, { maxAge: 120 });
                });
            });
    });

    it('appends charset to Content-Type when charSet option set', function () {
        var res = makeRes();
        return run(
            { directory: dir, charSet: 'utf-8' },
            makeReq('/hello.txt'),
            res
        ).then(function () {
            assert.strictEqual(
                res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
        });
    });

    it('sets ETag header when etag option is provided', function () {
        var res = makeRes();
        var seen = null;
        var etag = function (stats, o) {
            seen = { stats: stats, opts: o };
            return '"abc123"';
        };
        return run(
            { directory: dir, etag: etag },
            makeReq('/hello.txt'),
            res
        ).then(function () {
            assert.strictEqual(res.headers.etag, '"abc123"');
            assert.ok(seen);
            assert.strictEqual(seen.stats.size, content.length);
        });
    });

    it('does not set ETag when etag option is absent', function () {
        var res = makeRes();
        return run({ directory: dir }, makeReq('/hello.txt'), res).then(
            function () {
                assert.strictEqual(res.headers.etag, undefined);
            }
        );
    });

    it('serves .gz file and calls handledGzip when gzip enabled', function () {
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
        return run({ directory: dir, gzip: true }, req, res).then(function (
            arg
        ) {
            assert.strictEqual(arg, false);
            assert.strictEqual(handled, 1);
            assert.strictEqual(res.headers['content-encoding'], 'gzip');
            assert.strictEqual(res.statusCode, 200);
            assert.ok(res.body().equals(gzContent));
            assert.strictEqual(res.headers['content-length'], gzContent.length);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
        });
    });

    it('does not call handledGzip for non-gzip serving', function () {
        var res = makeRes();
        var handled = 0;
        res.handledGzip = function () {
            handled++;
        };
        return run({ directory: dir }, makeReq('/hello.txt'), res).then(
            function () {
                assert.strictEqual(handled, 0);
                assert.strictEqual(res.body().toString(), content);
            }
        );
    });

    it('serves gzip without error when res.handledGzip is absent', function () {
        var res = makeRes();
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        return run({ directory: dir, gzip: true }, req, res).then(function (
            arg
        ) {
            assert.strictEqual(arg, false);
            assert.ok(res.body().equals(gzContent));
        });
    });

    it('falls back to uncompressed file when .gz is missing', function () {
        var res = makeRes();
        var handled = 0;
        res.handledGzip = function () {
            handled++;
        };
        var req = makeReq('/hello.txt', {
            acceptsEncoding: function () {
                return true;
            }
        });
        return run({ directory: dir, gzip: true }, req, res).then(function (
            arg
        ) {
            assert.strictEqual(arg, false);
            assert.strictEqual(handled, 0);
            assert.strictEqual(res.body().toString(), content);
        });
    });

    it('serves a fixed file when options.file is given', function () {
        var res = makeRes();
        return run(
            { directory: dir, file: 'hello.txt' },
            makeReq('/anything'),
            res
        ).then(function (arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCode, 200);
            assert.strictEqual(res.body().toString(), content);
        });
    });
});
