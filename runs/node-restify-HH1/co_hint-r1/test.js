var assert = require('assert');
var sinon = require('sinon');
var errors = require('restify-errors');
var formatJSON = require('../lib/formatters/json.js');

describe('formatJSON', function () {
    var req;
    var res;

    beforeEach(function () {
        req = {};
        res = { setHeader: sinon.spy() };
    });

    it('serializes an object to JSON and returns the string', function () {
        var out = formatJSON(req, res, { a: 1, b: 'x' });
        assert.strictEqual(out, '{"a":1,"b":"x"}');
    });

    it('serializes arrays', function () {
        var out = formatJSON(req, res, [1, 2, 3]);
        assert.strictEqual(out, '[1,2,3]');
    });

    it('serializes strings with quotes', function () {
        var out = formatJSON(req, res, 'hello');
        assert.strictEqual(out, '"hello"');
    });

    it('serializes numbers and booleans', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, false), 'false');
    });

    it('serializes null as "null"', function () {
        var out = formatJSON(req, res, null);
        assert.strictEqual(out, 'null');
    });

    it('returns "null" when body is undefined', function () {
        var out = formatJSON(req, res, undefined);
        assert.strictEqual(out, 'null');
        assert(res.setHeader.calledOnce);
        assert(res.setHeader.calledWithExactly('Content-Length', 4));
    });

    it('returns "null" when body is omitted', function () {
        var out = formatJSON(req, res);
        assert.strictEqual(out, 'null');
    });

    it('sets Content-Length header to the serialized length', function () {
        var out = formatJSON(req, res, { a: 1 });
        assert(res.setHeader.calledOnce);
        assert(res.setHeader.calledWithExactly('Content-Length', out.length));
    });

    it('sets Content-Length in bytes for multibyte characters', function () {
        var body = { s: '\u00e9\u4e2d' };
        var out = formatJSON(req, res, body);
        var expected = Buffer.byteLength(out);
        assert(expected > out.length);
        assert(res.setHeader.calledWithExactly('Content-Length', expected));
    });

    it('throws InternalServerError for circular structures', function () {
        var body = {};
        body.self = body;
        var err;
        try {
            formatJSON(req, res, body);
        } catch (e) {
            err = e;
        }
        assert(err, 'expected an error to be thrown');
        assert(err instanceof errors.InternalServerError);
        assert.strictEqual(err.message, 'could not format response body');
        assert.strictEqual(err.statusCode, 500);
        assert(err.jse_cause instanceof Error);
        assert.deepStrictEqual(err.jse_info, { formatter: 'json' });
        assert(res.setHeader.notCalled);
    });

    it('throws InternalServerError when toJSON throws', function () {
        var cause = new Error('boom');
        var body = {
            toJSON: function () {
                throw cause;
            }
        };
        var err;
        try {
            formatJSON(req, res, body);
        } catch (e) {
            err = e;
        }
        assert(err instanceof errors.InternalServerError);
        assert.strictEqual(err.jse_cause, cause);
    });

    it('uses toJSON output when provided', function () {
        var body = {
            toJSON: function () {
                return { y: 2 };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"y":2}');
    });
});
