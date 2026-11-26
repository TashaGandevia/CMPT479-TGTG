'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function() {
    var dir;
    var textFile = 'hello.txt';
    var textContent = 'hello world';
    var gzContent = 'GZIPPEDCONTENT-xyz';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, textFile), textContent);
        fs.writeFileSync(path.join(dir, textFile + '.gz'), gzContent);
        fs.writeFileSync(path.join(dir, 'plain.txt'), 'plain');
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function() {
        [textFile, textFile + '.gz', 'plain.txt'].forEach(function(f) {
            try {
                fs.unlinkSync(path.join(dir, f));
            } catch (e) {
                // ignore
            }
        });
        try {
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore
        }
    });

    function makeReq(overrides) {
        var req = {
            method: 'GET',
            path: function() {
                return '/some/path';
            },
            acceptsEncoding: function() {
                return false;
            }
        };
        Object.keys(overrides || {}).forEach(function(k) {
            req[k] = overrides[k];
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
        res.cacheArgs = null;
        res.statusCodeWritten = null;
        res.gzipHandledCalls = 0;
        res.getBody = function() {
            return Buffer.concat(chunks).toString();
        };
        res.cache = function(o) {
            res.cacheArgs = o;
        };
        res.set = function(k, v) {
            res.headers[k] = v;
        };
        res.getHeader = function(k) {
            return res.headers[k];
        };
        res.setHeader = function(k, v) {
            res.headers[k] = v;
        };
        res.writeHead = function(code) {
            res.statusCodeWritten = code;
        };
        res.handledGzip = function() {
            res.gzipHandledCalls++;
        };
        return res;
    }

    function run(opts, req, res, cb) {
        var handler = serveStatic(opts);
        handler(req, res, function(arg) {
            cb(arg);
        });
    }

    function fileOpts(file, extra) {
        var o = { directory: dir, file: file };
        Object.keys(extra || {}).forEach(function(k) {
            o[k] = extra[k];
        });
        return o;
    }

    it('serves an existing file with status 200 and body, then next(false)', function(done) {
        var res = makeRes();
        run(fileOpts(textFile), makeReq(), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCodeWritten, 200);
            assert.strictEqual(res.getBody(), textContent);
            done();
        });
    });

    it('sets Content-Length, Content-Type and Last-Modified headers', function(done) {
        var res = makeRes();
        var stats = fs.statSync(path.join(dir, textFile));
        run(fileOpts(textFile), makeReq(), res, function() {
            assert.strictEqual(res.headers['Content-Length'], stats.size);
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            assert.strictEqual(
                new Date(res.headers['Last-Modified']).getTime(),
                stats.mtime.getTime()
            );
            done();
        });
    });

    it('uses default maxAge of 3600 when not specified', function(done) {
        var res = makeRes();
        run(fileOpts(textFile), makeReq(), res, function() {
            assert.deepStrictEqual(res.cacheArgs, { maxAge: 3600 });
            done();
        });
    });

    it('uses the provided maxAge, including 0', function(done) {
        var res = makeRes();
        run(fileOpts(textFile, { maxAge: 0 }), makeReq(), res, function() {
            assert.deepStrictEqual(res.cacheArgs, { maxAge: 0 });
            done();
        });
    });

    it('appends charset to Content-Type when charSet option set', function(done) {
        var res = makeRes();
        run(fileOpts(textFile, { charSet: 'utf-8' }), makeReq(), res, function() {
            assert.strictEqual(
                res.headers['Content-Type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('does not set charset when charSet option is absent', function(done) {
        var res = makeRes();
        run(fileOpts(textFile), makeReq(), res, function() {
            assert.strictEqual(res.headers['Content-Type'].indexOf('charset'), -1);
            done();
        });
    });

    it('sets ETag header from opts.etag(stats, opts)', function(done) {
        var res = makeRes();
        var seen = {};
        var opts = fileOpts(textFile, {
            etag: function(stats, o) {
                seen.stats = stats;
                seen.opts = o;
                return 'etag-' + stats.size;
            }
        });
        run(opts, makeReq(), res, function() {
            assert.strictEqual(res.headers.ETag, 'etag-' + textContent.length);
            assert.strictEqual(typeof seen.stats.isFile, 'function');
            assert.ok(seen.opts);
            done();
        });
    });

    it('does not set ETag when opts.etag is not provided', function(done) {
        var res = makeRes();
        run(fileOpts(textFile), makeReq(), res, function() {
            assert.strictEqual(res.headers.ETag, undefined);
            done();
        });
    });

    it('does not call handledGzip for non-gzip responses', function(done) {
        var res = makeRes();
        run(fileOpts(textFile), makeReq(), res, function() {
            assert.strictEqual(res.gzipHandledCalls, 0);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is enabled and accepted', function(done) {
        var res = makeRes();
        var gzStats = fs.statSync(path.join(dir, textFile + '.gz'));
        var req = makeReq({
            acceptsEncoding: function() {
                return true;
            }
        });
        run(fileOpts(textFile, { gzip: true }), req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.gzipHandledCalls, 1);
            assert.strictEqual(res.getBody(), gzContent);
            assert.strictEqual(res.headers['Content-Length'], gzStats.size);
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            done();
        });
    });

    it('does not serve gz when it is not accepted by the client', function(done) {
        var res = makeRes();
        run(fileOpts(textFile, { gzip: true }), makeReq(), res, function() {
            assert.strictEqual(res.gzipHandledCalls, 0);
            assert.strictEqual(res.getBody(), textContent);
            done();
        });
    });

    it('works when res.handledGzip is not defined', function(done) {
        var res = makeRes();
        res.handledGzip = undefined;
        var req = makeReq({
            acceptsEncoding: function() {
                return true;
            }
        });
        run(fileOpts(textFile, { gzip: true }), req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.getBody(), gzContent);
            done();
        });
    });

    it('calls next with a 404 error when the file does not exist', function(done) {
        var res = makeRes();
        run(fileOpts('missing-file.txt'), makeReq(), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCodeWritten, null);
            assert.strictEqual(res.getBody(), '');
            done();
        });
    });

    it('calls next with a 404 error when the path is a directory', function(done) {
        var res = makeRes();
        run(fileOpts('subdir'), makeReq(), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.statusCodeWritten, null);
            assert.deepStrictEqual(res.headers, {});
            done();
        });
    });

    it('calls next(false) without serving when connection state is close', function(done) {
        var res = makeRes();
        var req = makeReq({
            connectionState: function() {
                return 'close';
            }
        });
        run(fileOpts(textFile), req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCodeWritten, null);
            assert.strictEqual(res.cacheArgs, null);
            assert.deepStrictEqual(res.headers, {});
            done();
        });
    });

    it('calls next(false) on closed connection even when the file is missing', function(done) {
        var res = makeRes();
        var req = makeReq({
            connectionState: function() {
                return 'close';
            }
        });
        run(fileOpts('missing-file.txt'), req, res, function(arg) {
            assert.strictEqual(arg, false);
            done();
        });
    });

    it('serves normally when connectionState reports a non-close state', function(done) {
        var res = makeRes();
        var req = makeReq({
            connectionState: function() {
                return 'open';
            }
        });
        run(fileOpts(textFile), req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCodeWritten, 200);
            assert.strictEqual(res.getBody(), textContent);
            done();
        });
    });

    it('serves normally when connectionState is not a function', function(done) {
        var res = makeRes();
        var req = makeReq({ connectionState: 'close' });
        run(fileOpts(textFile), req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.statusCodeWritten, 200);
            done();
        });
    });
});
