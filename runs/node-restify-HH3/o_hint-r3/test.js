var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var sinon = require('sinon');
var mime = require('mime');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function() {
    var tmpDir;
    var content = 'hello static world';
    var gzContent = 'fake-gzip-bytes';

    before(function() {
        tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(tmpDir, 'hello.txt'), content);
        fs.writeFileSync(path.join(tmpDir, 'zipped.txt'), content);
        fs.writeFileSync(path.join(tmpDir, 'zipped.txt.gz'), gzContent);
        fs.writeFileSync(path.join(tmpDir, 'plain.txt'), content);
        fs.mkdirSync(path.join(tmpDir, 'sub'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(tmpDir, 'hello.txt'));
            fs.unlinkSync(path.join(tmpDir, 'zipped.txt'));
            fs.unlinkSync(path.join(tmpDir, 'zipped.txt.gz'));
            fs.unlinkSync(path.join(tmpDir, 'plain.txt'));
            fs.rmdirSync(path.join(tmpDir, 'sub'));
            fs.rmdirSync(tmpDir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeRes(extra) {
        var chunks = [];
        var res = new stream.Writable({
            write: function(chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = {};
        res.chunks = chunks;
        res.cache = sinon.spy();
        res.set = function(k, v) {
            res.headers[k] = v;
        };
        res.getHeader = function(k) {
            return res.headers[k];
        };
        res.setHeader = function(k, v) {
            res.headers[k] = v;
        };
        res.writeHead = sinon.spy();
        Object.keys(extra || {}).forEach(function(k) {
            res[k] = extra[k];
        });
        return res;
    }

    function makeReq(urlPath, extra) {
        var req = {
            method: 'GET',
            path: function() {
                return urlPath;
            },
            connectionState: function() {
                return 'open';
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

    function run(opts, req, res, cb) {
        var options = { directory: tmpDir };
        Object.keys(opts || {}).forEach(function(k) {
            options[k] = opts[k];
        });
        var serve = serveStatic(options);
        serve(req, res, function(arg) {
            cb(arg);
        });
    }

    it('serves an existing file with default headers and body', function(done) {
        var res = makeRes();
        run({}, makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(Buffer.concat(res.chunks).toString(), content);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.writeHead.firstCall.args[0], 200);
            assert.strictEqual(res.headers['Content-Length'], content.length);
            assert.strictEqual(
                res.headers['Content-Type'],
                mime.getType('hello.txt')
            );
            assert.ok(res.headers['Last-Modified'] instanceof Date);
            assert.ok(res.cache.calledOnce);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            done();
        });
    });

    it('uses custom maxAge when provided (including 0)', function(done) {
        var res = makeRes();
        run({ maxAge: 0 }, makeReq('/hello.txt'), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 0
            });
            done();
        });
    });

    it('uses custom maxAge value', function(done) {
        var res = makeRes();
        run({ maxAge: 120 }, makeReq('/hello.txt'), res, function() {
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 120
            });
            done();
        });
    });

    it('appends charset to Content-Type when charSet option is set', function(done) {
        var res = makeRes();
        run({ charSet: 'utf-8' }, makeReq('/hello.txt'), res, function() {
            assert.strictEqual(
                res.headers['Content-Type'],
                mime.getType('hello.txt') + '; charset=utf-8'
            );
            done();
        });
    });

    it('does not add charset when charSet option is not set', function(done) {
        var res = makeRes();
        run({}, makeReq('/hello.txt'), res, function() {
            assert.strictEqual(
                res.headers['Content-Type'].indexOf('charset'),
                -1
            );
            done();
        });
    });

    it('sets ETag header from opts.etag function', function(done) {
        var res = makeRes();
        var etag = sinon.stub().returns('"abc123"');
        run({ etag: etag }, makeReq('/hello.txt'), res, function() {
            assert.ok(etag.calledOnce);
            assert.strictEqual(typeof etag.firstCall.args[0].isFile, 'function');
            assert.strictEqual(etag.firstCall.args[0].size, content.length);
            assert.strictEqual(res.headers.ETag, '"abc123"');
            done();
        });
    });

    it('does not set ETag when opts.etag is absent', function(done) {
        var res = makeRes();
        run({}, makeReq('/hello.txt'), res, function() {
            assert.strictEqual(res.headers.ETag, undefined);
            done();
        });
    });

    it('calls next(false) and does nothing when connection is closed', function(done) {
        var res = makeRes();
        var req = makeReq('/hello.txt', {
            connectionState: function() {
                return 'close';
            }
        });
        run({}, req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.writeHead.notCalled);
            assert.ok(res.cache.notCalled);
            assert.strictEqual(res.chunks.length, 0);
            done();
        });
    });

    it('serves the file when connectionState is not a function', function(done) {
        var res = makeRes();
        var req = makeReq('/hello.txt', { connectionState: undefined });
        run({}, req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(Buffer.concat(res.chunks).toString(), content);
            done();
        });
    });

    it('returns a 404 ResourceNotFoundError when the file does not exist', function(done) {
        var res = makeRes();
        run({}, makeReq('/missing.txt'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(err.body.code, 'ResourceNotFound');
            assert.ok(res.writeHead.notCalled);
            assert.ok(res.cache.notCalled);
            done();
        });
    });

    it('returns a 404 when the path is a directory', function(done) {
        var res = makeRes();
        run({}, makeReq('/sub'), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(err.body.code, 'ResourceNotFound');
            assert.ok(res.writeHead.notCalled);
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is enabled and accepted', function(done) {
        var handledGzip = sinon.spy();
        var res = makeRes({ handledGzip: handledGzip });
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        run({ gzip: true }, req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(handledGzip.calledOnce);
            assert.strictEqual(res.headers['Content-Encoding'], 'gzip');
            assert.strictEqual(
                Buffer.concat(res.chunks).toString(),
                gzContent
            );
            assert.strictEqual(res.headers['Content-Length'], gzContent.length);
            assert.strictEqual(
                res.headers['Content-Type'],
                mime.getType('zipped.txt')
            );
            done();
        });
    });

    it('does not throw when gzip is served and res.handledGzip is missing', function(done) {
        var res = makeRes();
        var req = makeReq('/zipped.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        run({ gzip: true }, req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(
                Buffer.concat(res.chunks).toString(),
                gzContent
            );
            done();
        });
    });

    it('falls back to the plain file when no .gz exists and does not call handledGzip', function(done) {
        var handledGzip = sinon.spy();
        var res = makeRes({ handledGzip: handledGzip });
        var req = makeReq('/plain.txt', {
            acceptsEncoding: function() {
                return true;
            }
        });
        run({ gzip: true }, req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(handledGzip.notCalled);
            assert.strictEqual(res.headers['Content-Encoding'], undefined);
            assert.strictEqual(Buffer.concat(res.chunks).toString(), content);
            done();
        });
    });

    it('does not call handledGzip for non-gzip serving', function(done) {
        var handledGzip = sinon.spy();
        var res = makeRes({ handledGzip: handledGzip });
        run({}, makeReq('/hello.txt'), res, function() {
            assert.ok(handledGzip.notCalled);
            done();
        });
    });
});
