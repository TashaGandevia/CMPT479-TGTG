'use strict';

var assert = require('assert');
var EventEmitter = require('events').EventEmitter;
var fs = require('fs');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var DIR = '/tmp/restify-static-test';
    var FILE = DIR + '/foo.txt';

    var sandbox;
    var fstream;

    function makeStats(opts) {
        opts = opts || {};
        return {
            isFile: function () {
                return opts.isFile !== false;
            },
            size: 42,
            mtime: new Date(1000000)
        };
    }

    function makeReq(extra) {
        var req = {
            method: 'GET',
            path: function () {
                return '/foo.txt';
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

    function makeRes(extra) {
        var res = new EventEmitter();
        var headers = {};
        res.cache = sinon.spy();
        res.set = sinon.spy(function (k, v) {
            headers[k] = v;
        });
        res.setHeader = sinon.spy(function (k, v) {
            headers[k] = v;
        });
        res.getHeader = sinon.spy(function (k) {
            return headers[k];
        });
        res.writeHead = sinon.spy();
        Object.keys(extra || {}).forEach(function (k) {
            res[k] = extra[k];
        });
        res._headers = headers;
        return res;
    }

    beforeEach(function () {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
        fstream = new EventEmitter();
        fstream.pipe = sinon.spy();
        fstream.close = sinon.spy();
        sandbox.stub(fs, 'createReadStream').returns(fstream);
    });

    afterEach(function () {
        sandbox.restore();
    });

    it('calls next(false) when the connection state is close', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var next = sinon.spy();
        var req = makeReq({
            connectionState: function () {
                return 'close';
            }
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(req, res, next);

        assert.strictEqual(next.callCount, 1);
        assert.strictEqual(next.firstCall.args[0], false);
        assert.strictEqual(fs.createReadStream.callCount, 0);
    });

    it('proceeds when connectionState is not close', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var next = sinon.spy();
        var req = makeReq({
            connectionState: function () {
                return 'open';
            }
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(req, res, next);

        assert.strictEqual(fs.createReadStream.callCount, 1);
        assert.strictEqual(next.callCount, 0);
    });

    it('passes a 404 error to next when stat fails', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(new Error('ENOENT'));
        });
        var next = sinon.spy();
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, next);

        assert.strictEqual(next.callCount, 1);
        var err = next.firstCall.args[0];
        assert.ok(err instanceof Error);
        assert.strictEqual(err.statusCode, 404);
        assert.strictEqual(fs.createReadStream.callCount, 0);
    });

    it('passes a 404 error to next when path is not a file', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats({ isFile: false }));
        });
        var next = sinon.spy();
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, next);

        assert.strictEqual(next.callCount, 1);
        var err = next.firstCall.args[0];
        assert.ok(err instanceof Error);
        assert.strictEqual(err.statusCode, 404);
        assert.strictEqual(fs.createReadStream.callCount, 0);
    });

    it('creates a read stream for the file on success', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var next = sinon.spy();
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, next);

        assert.strictEqual(fs.createReadStream.callCount, 1);
        assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE);
        assert.strictEqual(next.callCount, 0);
    });

    it('sets headers, writes 200, pipes and calls next(false)', function () {
        var stats = makeStats();
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, stats);
        });
        var next = sinon.spy();
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, next);
        fstream.emit('open', 5);

        assert.ok(res.cache.calledOnce);
        assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 3600 });
        assert.ok(res.set.calledWith('Content-Length', 42));
        assert.ok(res.set.calledWith('Content-Type', 'text/plain'));
        assert.ok(res.set.calledWith('Last-Modified', stats.mtime));
        assert.ok(res.writeHead.calledOnce);
        assert.strictEqual(res.writeHead.firstCall.args[0], 200);
        assert.ok(fstream.pipe.calledOnce);
        assert.strictEqual(fstream.pipe.firstCall.args[0], res);
        assert.strictEqual(next.callCount, 0);

        fstream.emit('close');

        assert.strictEqual(next.callCount, 1);
        assert.strictEqual(next.firstCall.args[0], false);
    });

    it('uses the configured maxAge', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR, maxAge: 10 })(
            makeReq(),
            res,
            sinon.spy()
        );
        fstream.emit('open', 5);

        assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 10 });
    });

    it('respects maxAge of 0', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR, maxAge: 0 })(
            makeReq(),
            res,
            sinon.spy()
        );
        fstream.emit('open', 5);

        assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 0 });
    });

    it('appends charset to the Content-Type when configured', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR, charSet: 'utf-8' })(
            makeReq(),
            res,
            sinon.spy()
        );
        fstream.emit('open', 5);

        assert.ok(
            res.setHeader.calledWith('Content-Type', 'text/plain; charset=utf-8')
        );
    });

    it('does not call setHeader for charset when not configured', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.strictEqual(res.setHeader.neverCalledWith('Content-Type'), true);
    });

    it('sets the ETag header when an etag function is configured', function () {
        var stats = makeStats();
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, stats);
        });
        var etag = sinon.spy(function () {
            return '"abc"';
        });
        var res = makeRes();

        serveStatic({ directory: DIR, etag: etag })(
            makeReq(),
            res,
            sinon.spy()
        );
        fstream.emit('open', 5);

        assert.ok(etag.calledOnce);
        assert.strictEqual(etag.firstCall.args[0], stats);
        assert.ok(res.set.calledWith('ETag', '"abc"'));
    });

    it('does not set ETag when no etag function is configured', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.ok(!res.set.calledWith('ETag'));
    });

    it('closes the file stream when the response closes', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, sinon.spy());
        assert.strictEqual(fstream.close.callCount, 0);

        res.emit('close');

        assert.strictEqual(fstream.close.callCount, 1);
    });

    it('does not write headers before the stream opens', function () {
        sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(null, makeStats());
        });
        var res = makeRes();

        serveStatic({ directory: DIR })(makeReq(), res, sinon.spy());

        assert.strictEqual(res.writeHead.callCount, 0);
        assert.strictEqual(res.cache.callCount, 0);
        assert.strictEqual(fstream.pipe.callCount, 0);
    });

    describe('gzip handling', function () {
        it('serves the .gz file and calls res.handledGzip', function () {
            sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
                cb(null, makeStats());
            });
            var req = makeReq({
                acceptsEncoding: function () {
                    return true;
                }
            });
            var res = makeRes({ handledGzip: sinon.spy() });

            serveStatic({ directory: DIR, gzip: true })(req, res, sinon.spy());

            assert.strictEqual(res.handledGzip.callCount, 1);
            assert.strictEqual(
                fs.createReadStream.firstCall.args[0],
                FILE + '.gz'
            );
        });

        it('does not throw if res.handledGzip is absent', function () {
            sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
                cb(null, makeStats());
            });
            var req = makeReq({
                acceptsEncoding: function () {
                    return true;
                }
            });
            var res = makeRes();

            serveStatic({ directory: DIR, gzip: true })(req, res, sinon.spy());

            assert.strictEqual(
                fs.createReadStream.firstCall.args[0],
                FILE + '.gz'
            );
        });

        it('falls back to the plain file when .gz is missing', function () {
            sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
                if (/\.gz$/.test(f)) {
                    cb(new Error('ENOENT'));
                } else {
                    cb(null, makeStats());
                }
            });
            var req = makeReq({
                acceptsEncoding: function () {
                    return true;
                }
            });
            var res = makeRes({ handledGzip: sinon.spy() });

            serveStatic({ directory: DIR, gzip: true })(req, res, sinon.spy());

            assert.strictEqual(res.handledGzip.callCount, 0);
            assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE);
        });

        it('does not call handledGzip for non-gzip serving', function () {
            sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
                cb(null, makeStats());
            });
            var res = makeRes({ handledGzip: sinon.spy() });

            serveStatic({ directory: DIR })(makeReq(), res, sinon.spy());

            assert.strictEqual(res.handledGzip.callCount, 0);
            assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE);
        });
    });
});
