'use strict';

var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

describe('serveFileFromStats (via serveStatic)', function() {
    var dir;
    var content = 'hello static world';
    var gzContent = 'pretend-this-is-gzipped';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'file.txt'), content);
        fs.writeFileSync(path.join(dir, 'file.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function() {
        try {
            fs.unlinkSync(path.join(dir, 'file.txt'));
            fs.unlinkSync(path.join(dir, 'file.txt.gz'));
            fs.rmdirSync(path.join(dir, 'subdir'));
            fs.rmdirSync(dir);
        } catch (e) {
            // ignore cleanup errors
        }
    });

    function makeReq(overrides) {
        var req = {
            method: 'GET',
            params: {},
            path: function() {
                return '/file.txt';
            },
            acceptsEncoding: function() {
                return true;
            }
        };
        Object.keys(overrides || {}).forEach(function(k) {
            req[k] = overrides[k];
        });
        return req;
    }

    function makeRes() {
        var chunks = [];
        var headers = {};
        var res = new stream.Writable({
            write: function(chunk, enc, cb) {
                chunks.push(Buffer.from(chunk));
                cb();
            }
        });
        res.headers = headers;
        res.cache = sinon.spy();
        res.set = function(k, v) {
            headers[k.toLowerCase()] = v;
        };
        res.getHeader = function(k) {
            return headers[k.toLowerCase()];
        };
        res.setHeader = function(k, v) {
            headers[k.toLowerCase()] = v;
        };
        res.writeHead = sinon.spy();
        res.body = function() {
            return Buffer.concat(chunks).toString();
        };
        return res;
    }

    function run(opts, reqOverrides, res) {
        res = res || makeRes();
        var req = makeReq(reqOverrides);
        return new Promise(function(resolve) {
            var handler = serveStatic(opts);
            handler(req, res, function(err) {
                resolve({ err: err, res: res });
            });
        });
    }

    it('should call next(false) when the connection is closed', function() {
        return run(
            { directory: dir, file: 'file.txt' },
            {
                connectionState: function() {
                    return 'close';
                }
            }
        ).then(function(r) {
            assert.strictEqual(r.err, false);
            assert.strictEqual(r.res.writeHead.called, false);
            assert.strictEqual(r.res.cache.called, false);
        });
    });

    it('should still serve when connectionState is not close', function() {
        return run(
            { directory: dir, file: 'file.txt' },
            {
                connectionState: function() {
                    return 'open';
                }
            }
        ).then(function(r) {
            assert.strictEqual(r.err, false);
            assert.strictEqual(r.res.body(), content);
        });
    });

    it('should return a 404 error when the file does not exist', function() {
        return run({ directory: dir, file: 'missing.txt' }).then(function(r) {
            assert.ok(r.err instanceof Error);
            assert.strictEqual(r.err.statusCode, 404);
            assert.strictEqual(r.res.writeHead.called, false);
        });
    });

    it('should return a 404 error when the path is a directory', function() {
        return run({ directory: dir, file: 'subdir' }).then(function(r) {
            assert.ok(r.err instanceof Error);
            assert.strictEqual(r.err.statusCode, 404);
            assert.strictEqual(r.res.writeHead.called, false);
        });
    });

    it('should serve the file with status 200 and correct headers', function() {
        return run({ directory: dir, file: 'file.txt' }).then(function(r) {
            var res = r.res;
            assert.strictEqual(r.err, false);
            assert.ok(res.writeHead.calledOnce);
            assert.strictEqual(res.writeHead.firstCall.args[0], 200);
            assert.strictEqual(res.body(), content);
            assert.strictEqual(res.headers['content-length'], content.length);
            assert.strictEqual(res.headers['content-type'], 'text/plain');
            assert.ok(res.headers['last-modified'] instanceof Date);
        });
    });

    it('should use a default maxAge of 3600', function() {
        return run({ directory: dir, file: 'file.txt' }).then(function(r) {
            assert.ok(r.res.cache.calledOnce);
            assert.deepStrictEqual(r.res.cache.firstCall.args[0], {
                maxAge: 3600
            });
        });
    });

    it('should honour a custom maxAge, including 0', function() {
        return run({ directory: dir, file: 'file.txt', maxAge: 0 }).then(
            function(r) {
                assert.deepStrictEqual(r.res.cache.firstCall.args[0], {
                    maxAge: 0
                });
            }
        );
    });

    it('should append charset to the Content-Type when configured', function() {
        return run({
            directory: dir,
            file: 'file.txt',
            charSet: 'utf-8'
        }).then(function(r) {
            assert.strictEqual(
                r.res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
        });
    });

    it('should set the ETag header when an etag function is given', function() {
        var etag = sinon.spy(function() {
            return '"abc123"';
        });
        return run({ directory: dir, file: 'file.txt', etag: etag }).then(
            function(r) {
                assert.ok(etag.calledOnce);
                assert.ok(typeof etag.firstCall.args[0].isFile === 'function');
                assert.strictEqual(r.res.headers['etag'], '"abc123"');
            }
        );
    });

    it('should not set an ETag header when no etag function is given', function() {
        return run({ directory: dir, file: 'file.txt' }).then(function(r) {
            assert.strictEqual(r.res.headers['etag'], undefined);
        });
    });

    it('should serve the .gz file and call handledGzip when gzip applies', function() {
        var res = makeRes();
        res.handledGzip = sinon.spy();
        return run({ directory: dir, file: 'file.txt', gzip: true }, {}, res).then(
            function(r) {
                assert.strictEqual(r.err, false);
                assert.ok(res.handledGzip.calledOnce);
                assert.strictEqual(res.body(), gzContent);
                assert.strictEqual(
                    res.headers['content-length'],
                    gzContent.length
                );
                assert.strictEqual(res.headers['content-type'], 'text/plain');
            }
        );
    });

    it('should serve the gz file when res.handledGzip is not defined', function() {
        return run({ directory: dir, file: 'file.txt', gzip: true }).then(
            function(r) {
                assert.strictEqual(r.err, false);
                assert.strictEqual(r.res.body(), gzContent);
            }
        );
    });

    it('should not call handledGzip when serving a non-gzip file', function() {
        var res = makeRes();
        res.handledGzip = sinon.spy();
        return run({ directory: dir, file: 'file.txt' }, {}, res).then(
            function() {
                assert.strictEqual(res.handledGzip.called, false);
                assert.strictEqual(res.body(), content);
            }
        );
    });

    it('should serve the plain file if client does not accept gzip', function() {
        var res = makeRes();
        res.handledGzip = sinon.spy();
        return run(
            { directory: dir, file: 'file.txt', gzip: true },
            {
                acceptsEncoding: function() {
                    return false;
                }
            },
            res
        ).then(function() {
            assert.strictEqual(res.handledGzip.called, false);
            assert.strictEqual(res.body(), content);
        });
    });
});
