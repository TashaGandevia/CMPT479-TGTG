var assert = require('assert');
var fs = require('fs');
var os = require('os');
var path = require('path');
var stream = require('stream');
var sinon = require('sinon');

var serveStatic = require('../lib/plugins/static.js');

function MockRes() {
    stream.Writable.call(this);
    this.headers = {};
    this.statusCode = null;
    this.chunks = [];
    this.cache = sinon.spy();
    this.handledGzip = sinon.spy();
}
MockRes.prototype = Object.create(stream.Writable.prototype);
MockRes.prototype.constructor = MockRes;
MockRes.prototype._write = function _write(chunk, enc, cb) {
    this.chunks.push(Buffer.from(chunk));
    cb();
};
MockRes.prototype.set = function set(k, v) {
    this.headers[k.toLowerCase()] = v;
};
MockRes.prototype.setHeader = MockRes.prototype.set;
MockRes.prototype.getHeader = function getHeader(k) {
    return this.headers[k.toLowerCase()];
};
MockRes.prototype.writeHead = function writeHead(code) {
    this.statusCode = code;
};
MockRes.prototype.body = function body() {
    return Buffer.concat(this.chunks).toString();
};

describe('static plugin serveFileFromStats', function() {
    var dir;
    var content = 'hello static world';
    var gzContent = 'pretend-gzipped-bytes';

    before(function() {
        dir = fs.mkdtempSync(path.join(os.tmpdir(), 'restify-static-'));
        fs.writeFileSync(path.join(dir, 'hello.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt'), content);
        fs.writeFileSync(path.join(dir, 'zipped.txt.gz'), gzContent);
        fs.mkdirSync(path.join(dir, 'subdir'));
    });

    after(function() {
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

    function run(opts, reqPath, reqExtra) {
        opts = Object.assign({ directory: dir }, opts || {});
        var serve = serveStatic(opts);
        var req = Object.assign(
            {
                method: 'GET',
                url: reqPath,
                path: function() {
                    return reqPath;
                },
                acceptsEncoding: function() {
                    return true;
                }
            },
            reqExtra || {}
        );
        var res = new MockRes();
        return new Promise(function(resolve) {
            serve(req, res, function(arg) {
                resolve({ arg: arg, res: res });
            });
        });
    }

    it('calls next(false) when the connection state is close', function() {
        return run({}, '/hello.txt', {
            connectionState: function() {
                return 'close';
            }
        }).then(function(r) {
            assert.strictEqual(r.arg, false);
            assert.strictEqual(r.res.statusCode, null);
            assert.strictEqual(r.res.body(), '');
        });
    });

    it('serves the file when connectionState is not closed', function() {
        return run({}, '/hello.txt', {
            connectionState: function() {
                return 'open';
            }
        }).then(function(r) {
            assert.strictEqual(r.arg, false);
            assert.strictEqual(r.res.statusCode, 200);
            assert.strictEqual(r.res.body(), content);
        });
    });

    it('returns a 404 error when the file does not exist', function() {
        return run({}, '/missing.txt').then(function(r) {
            assert.ok(r.arg instanceof Error);
            assert.strictEqual(r.arg.statusCode, 404);
            assert.strictEqual(r.res.statusCode, null);
        });
    });

    it('returns a 404 error when the path is a directory', function() {
        return run({}, '/subdir').then(function(r) {
            assert.ok(r.arg instanceof Error);
            assert.strictEqual(r.arg.statusCode, 404);
            assert.strictEqual(r.res.statusCode, null);
        });
    });

    it('serves an existing file with correct status, headers, body', function() {
        var stats = fs.statSync(path.join(dir, 'hello.txt'));
        return run({}, '/hello.txt').then(function(r) {
            assert.strictEqual(r.arg, false);
            assert.strictEqual(r.res.statusCode, 200);
            assert.strictEqual(r.res.body(), content);
            assert.strictEqual(r.res.headers['content-length'], stats.size);
            assert.strictEqual(r.res.headers['content-type'], 'text/plain');
            assert.strictEqual(
                r.res.headers['last-modified'].getTime(),
                stats.mtime.getTime()
            );
            assert.strictEqual(r.res.handledGzip.called, false);
        });
    });

    it('uses default maxAge of 3600', function() {
        return run({}, '/hello.txt').then(function(r) {
            assert.ok(r.res.cache.calledOnce);
            assert.deepStrictEqual(r.res.cache.firstCall.args[0], {
                maxAge: 3600
            });
        });
    });

    it('uses a custom maxAge', function() {
        return run({ maxAge: 10 }, '/hello.txt').then(function(r) {
            assert.deepStrictEqual(r.res.cache.firstCall.args[0], {
                maxAge: 10
            });
        });
    });

    it('respects maxAge of 0', function() {
        return run({ maxAge: 0 }, '/hello.txt').then(function(r) {
            assert.deepStrictEqual(r.res.cache.firstCall.args[0], {
                maxAge: 0
            });
        });
    });

    it('appends charset to Content-Type when charSet is set', function() {
        return run({ charSet: 'utf-8' }, '/hello.txt').then(function(r) {
            assert.strictEqual(
                r.res.headers['content-type'],
                'text/plain; charset=utf-8'
            );
        });
    });

    it('does not add charset when charSet is not set', function() {
        return run({}, '/hello.txt').then(function(r) {
            assert.strictEqual(r.res.headers['content-type'], 'text/plain');
        });
    });

    it('sets ETag header using the etag option', function() {
        var etag = sinon.stub().returns('"abc123"');
        return run({ etag: etag }, '/hello.txt').then(function(r) {
            assert.ok(etag.calledOnce);
            assert.ok(typeof etag.firstCall.args[0].isFile === 'function');
            assert.strictEqual(r.res.headers.etag, '"abc123"');
        });
    });

    it('does not set ETag when etag option is absent', function() {
        return run({}, '/hello.txt').then(function(r) {
            assert.strictEqual(r.res.headers.etag, undefined);
        });
    });

    it('serves the .gz file and calls handledGzip when gzip is used', function() {
        var stats = fs.statSync(path.join(dir, 'zipped.txt.gz'));
        return run({ gzip: true }, '/zipped.txt').then(function(r) {
            assert.strictEqual(r.arg, false);
            assert.strictEqual(r.res.statusCode, 200);
            assert.strictEqual(r.res.body(), gzContent);
            assert.ok(r.res.handledGzip.calledOnce);
            assert.strictEqual(r.res.headers['content-length'], stats.size);
            assert.strictEqual(r.res.headers['content-type'], 'text/plain');
        });
    });

    it('serves the plain file when gzip enabled but no .gz exists', function() {
        return run({ gzip: true }, '/hello.txt').then(function(r) {
            assert.strictEqual(r.res.statusCode, 200);
            assert.strictEqual(r.res.body(), content);
            assert.strictEqual(r.res.handledGzip.called, false);
        });
    });

    it('serves the plain file when the client does not accept gzip', function() {
        return run({ gzip: true }, '/zipped.txt', {
            acceptsEncoding: function() {
                return false;
            }
        }).then(function(r) {
            assert.strictEqual(r.res.body(), content);
            assert.strictEqual(r.res.handledGzip.called, false);
        });
    });

    it('does not throw if res has no handledGzip when gzipping', function() {
        var serve = serveStatic({ directory: dir, gzip: true });
        var req = {
            method: 'GET',
            url: '/zipped.txt',
            path: function() {
                return '/zipped.txt';
            },
            acceptsEncoding: function() {
                return true;
            }
        };
        var res = new MockRes();
        res.handledGzip = undefined;
        return new Promise(function(resolve) {
            serve(req, res, resolve);
        }).then(function(arg) {
            assert.strictEqual(arg, false);
            assert.strictEqual(res.body(), gzContent);
        });
    });
});
