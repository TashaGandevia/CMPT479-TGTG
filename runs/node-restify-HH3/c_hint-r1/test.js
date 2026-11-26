'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var PassThrough = require('stream').PassThrough;
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function() {
    var dir;

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'a.txt'), 'hello world');
        fs.writeFileSync(path.join(dir, 'a.txt.gz'), 'gzipped-bytes');
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(dir, 'a.txt'));
            fs.unlinkSync(path.join(dir, 'a.txt.gz'));
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(extra) {
        var req = {
            method: 'GET',
            path: function() {
                return '/a.txt';
            },
            getRoute: function() {
                return { path: '/' };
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
        res.headers = {};
        res.chunks = [];
        res.on('data', function(c) {
            res.chunks.push(c);
        });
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
        res.writeHead = sinon.spy();
        return res;
    }

    it('calls next(false) when the connection state is close', function(done) {
        var serve = serveStatic({ directory: dir, file: 'a.txt' });
        var req = makeReq({
            connectionState: function() {
                return 'close';
            }
        });
        var res = makeRes();
        serve(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('calls next with a 404 error when the file does not exist', function(done) {
        var serve = serveStatic({ directory: dir, file: 'missing.txt' });
        var res = makeRes();
        serve(makeReq(), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('calls next with a 404 error when the path is a directory', function(done) {
        var serve = serveStatic({ directory: dir, file: 'subdir' });
        var res = makeRes();
        serve(makeReq(), res, function(err) {
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 404);
            assert.strictEqual(res.writeHead.called, false);
            done();
        });
    });

    it('streams the file with default headers and maxAge 3600', function(done) {
        var serve = serveStatic({ directory: dir, file: 'a.txt' });
        var res = makeRes();
        var stats = fs.statSync(path.join(dir, 'a.txt'));
        serve(makeReq(), res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.writeHead.firstCall.args[0], 200);
            assert.deepStrictEqual(res.cache.firstCall.args[0], {
                maxAge: 3600
            });
            assert.strictEqual(res.headers['Content-Length'], stats.size);
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            assert.strictEqual(
                res.headers['Last-Modified'].getTime(),
                stats.mtime.getTime()
            );
            assert.strictEqual(Buffer.concat(res.chunks).toString(), 'hello world');
            done();
        });
    });

    it('uses a custom maxAge, including 0', function(done) {
        var serve = serveStatic({ directory: dir, file: 'a.txt', maxAge: 0 });
        var res = makeRes();
        serve(makeReq(), res, function() {
            assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 0 });
            done();
        });
    });

    it('appends charset to Content-Type when charSet is set', function(done) {
        var serve = serveStatic({
            directory: dir,
            file: 'a.txt',
            charSet: 'utf-8'
        });
        var res = makeRes();
        serve(makeReq(), res, function() {
            assert.strictEqual(
                res.headers['Content-Type'],
                'text/plain; charset=utf-8'
            );
            done();
        });
    });

    it('sets the ETag header when opts.etag is provided', function(done) {
        var etag = sinon.stub().returns('"my-etag"');
        var serve = serveStatic({ directory: dir, file: 'a.txt' });
        // etag is not validated by assert in all versions; pass through options
        var serveWithEtag = serveStatic({
            directory: dir,
            file: 'a.txt',
            etag: etag
        });
        assert.strictEqual(typeof serve, 'function');
        var res = makeRes();
        serveWithEtag(makeReq(), res, function() {
            assert.ok(etag.calledOnce);
            assert.strictEqual(res.headers.ETag, '"my-etag"');
            done();
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is available', function(done) {
        var serve = serveStatic({
            directory: dir,
            file: 'a.txt',
            gzip: true
        });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        var req = makeReq({
            acceptsEncoding: function() {
                return true;
            }
        });
        serve(req, res, function(arg) {
            assert.strictEqual(arg, false);
            assert.ok(res.handledGzip.calledOnce);
            assert.strictEqual(
                Buffer.concat(res.chunks).toString(),
                'gzipped-bytes'
            );
            assert.strictEqual(res.headers['Content-Type'], 'text/plain');
            assert.strictEqual(
                res.headers['Content-Length'],
                fs.statSync(path.join(dir, 'a.txt.gz')).size
            );
            done();
        });
    });

    it('does not call handledGzip when serving the uncompressed file', function(done) {
        var serve = serveStatic({ directory: dir, file: 'a.txt' });
        var res = makeRes();
        res.handledGzip = sinon.spy();
        serve(makeReq(), res, function() {
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(Buffer.concat(res.chunks).toString(), 'hello world');
            done();
        });
    });
});
