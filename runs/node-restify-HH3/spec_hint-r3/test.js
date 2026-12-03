var assert = require('assert');
var EventEmitter = require('events').EventEmitter;
var fs = require('fs');
var path = require('path');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function () {
    var DIR = '/tmp/static-test-dir';
    var FILE = path.join(DIR, '/file.txt');
    var sandbox;
    var fstream;

    function makeReq(overrides) {
        var req = {
            method: 'GET',
            path: function () {
                return '/file.txt';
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
        var res = new EventEmitter();
        var headers = {};
        res.cache = sinon.stub();
        res.set = sinon.spy(function (k, v) {
            headers[k] = v;
        });
        res.setHeader = sinon.spy(function (k, v) {
            headers[k] = v;
        });
        res.getHeader = sinon.spy(function (k) {
            return headers[k];
        });
        res.writeHead = sinon.stub();
        res.headers = headers;
        return res;
    }

    function makeStats(isFile) {
        return {
            isFile: function () {
                return isFile;
            },
            size: 42,
            mtime: new Date(1000000)
        };
    }

    function stubStat(err, stats) {
        return sandbox.stub(fs, 'stat').callsFake(function (f, cb) {
            cb(err, stats);
        });
    }

    beforeEach(function () {
        sandbox = sinon.createSandbox
            ? sinon.createSandbox()
            : sinon.sandbox.create();
        fstream = new EventEmitter();
        fstream.pipe = sandbox.stub();
        fstream.close = sandbox.stub();
        sandbox.stub(fs, 'createReadStream').returns(fstream);
    });

    afterEach(function () {
        sandbox.restore();
    });

    it('calls next(false) when the connection is closed', function () {
        var statStub = stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR });
        var next = sinon.spy();
        var req = makeReq({
            connectionState: function () {
                return 'close';
            }
        });

        serve(req, makeRes(), next);

        assert.ok(statStub.called);
        assert.ok(next.calledOnce);
        assert.strictEqual(next.firstCall.args[0], false);
        assert.ok(fs.createReadStream.notCalled);
    });

    it('passes a ResourceNotFoundError when stat fails', function () {
        stubStat(new Error('ENOENT'), undefined);
        var serve = serveStatic({ directory: DIR });
        var next = sinon.spy();

        serve(makeReq(), makeRes(), next);

        assert.ok(next.calledOnce);
        var err = next.firstCall.args[0];
        assert.ok(err instanceof Error);
        assert.strictEqual(err.statusCode, 404);
        assert.ok(fs.createReadStream.notCalled);
    });

    it('passes a ResourceNotFoundError when path is not a file', function () {
        stubStat(null, makeStats(false));
        var serve = serveStatic({ directory: DIR });
        var next = sinon.spy();

        serve(makeReq(), makeRes(), next);

        assert.ok(next.calledOnce);
        var err = next.firstCall.args[0];
        assert.ok(err instanceof Error);
        assert.strictEqual(err.statusCode, 404);
        assert.ok(fs.createReadStream.notCalled);
    });

    it('streams the file with default headers', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR });
        var next = sinon.spy();
        var res = makeRes();

        serve(makeReq(), res, next);

        assert.ok(fs.createReadStream.calledOnce);
        assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE);
        assert.ok(next.notCalled);

        fstream.emit('open', 5);

        assert.ok(res.cache.calledOnce);
        assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 3600 });
        assert.ok(res.set.calledWith('Content-Length', 42));
        assert.ok(res.set.calledWith('Content-Type', 'text/plain'));
        assert.ok(res.set.calledWith('Last-Modified', new Date(1000000)));
        assert.ok(res.writeHead.calledOnce);
        assert.strictEqual(res.writeHead.firstCall.args[0], 200);
        assert.ok(fstream.pipe.calledOnceWithExactly(res));
        assert.ok(next.notCalled);

        fstream.emit('close');

        assert.ok(next.calledOnce);
        assert.strictEqual(next.firstCall.args[0], false);
    });

    it('uses a custom maxAge, including 0', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR, maxAge: 0 });
        var res = makeRes();

        serve(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.deepStrictEqual(res.cache.firstCall.args[0], { maxAge: 0 });
    });

    it('appends charset to Content-Type when charSet is set', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR, charSet: 'utf-8' });
        var res = makeRes();

        serve(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.ok(
            res.setHeader.calledWith('Content-Type', 'text/plain; charset=utf-8')
        );
    });

    it('sets ETag when an etag function is provided', function () {
        stubStat(null, makeStats(true));
        var etag = sinon.stub().returns('"abc"');
        var serve = serveStatic({ directory: DIR });
        // etag is not validated by assert in all versions; set via options
        var serveWithEtag = serveStatic({ directory: DIR, etag: etag });
        var res = makeRes();

        assert.strictEqual(typeof serve, 'function');
        serveWithEtag(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.ok(etag.calledOnce);
        assert.ok(res.set.calledWith('ETag', '"abc"'));
    });

    it('does not set ETag when no etag option is given', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR });
        var res = makeRes();

        serve(makeReq(), res, sinon.spy());
        fstream.emit('open', 5);

        assert.ok(!res.set.calledWith('ETag'));
    });

    it('serves the .gz file and calls handledGzip when gzip is used', function () {
        var statStub = stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR, gzip: true });
        var res = makeRes();
        res.handledGzip = sinon.stub();
        var req = makeReq({
            acceptsEncoding: function () {
                return true;
            }
        });

        serve(req, res, sinon.spy());

        assert.strictEqual(statStub.firstCall.args[0], FILE + '.gz');
        assert.ok(res.handledGzip.calledOnce);
        assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE + '.gz');
    });

    it('does not fail on gzip when res.handledGzip is missing', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR, gzip: true });
        var res = makeRes();
        var req = makeReq({
            acceptsEncoding: function () {
                return true;
            }
        });

        serve(req, res, sinon.spy());

        assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE + '.gz');
    });

    it('closes the file stream when the response closes', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR });
        var res = makeRes();

        serve(makeReq(), res, sinon.spy());
        assert.ok(fstream.close.notCalled);

        res.emit('close');

        assert.ok(fstream.close.calledOnce);
    });

    it('does not call handledGzip for non-gzip files', function () {
        stubStat(null, makeStats(true));
        var serve = serveStatic({ directory: DIR });
        var res = makeRes();
        res.handledGzip = sinon.stub();

        serve(makeReq(), res, sinon.spy());

        assert.ok(res.handledGzip.notCalled);
        assert.strictEqual(fs.createReadStream.firstCall.args[0], FILE);
    });
});
