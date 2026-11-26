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
        var result = formatJSON(req, res, { a: 1, b: 'two' });
        assert.strictEqual(result, '{"a":1,"b":"two"}');
    });

    it('sets Content-Length to the byte length of the data', function () {
        var result = formatJSON(req, res, { a: 1 });
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('returns "null" when body is undefined and sets Content-Length 4', function () {
        var result = formatJSON(req, res, undefined);
        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.calledOnce, true);
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            4
        ]);
    });

    it('returns "null" when body is null', function () {
        var result = formatJSON(req, res, null);
        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('serializes arrays', function () {
        assert.strictEqual(formatJSON(req, res, [1, 2, 3]), '[1,2,3]');
    });

    it('serializes strings with quotes', function () {
        assert.strictEqual(formatJSON(req, res, 'hi'), '"hi"');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('serializes numbers and booleans', function () {
        assert.strictEqual(formatJSON(req, res, 0), '0');
        assert.strictEqual(formatJSON(req, res, false), 'false');
    });

    it('uses byte length rather than character length for multibyte chars', function () {
        var body = { s: '\u00e9\u20ac' };
        var result = formatJSON(req, res, body);
        var len = res.setHeader.firstCall.args[1];
        assert.strictEqual(len, Buffer.byteLength(result));
        assert.ok(len > result.length);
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
        assert.ok(err, 'expected an error to be thrown');
        assert.ok(err instanceof errors.InternalServerError);
        assert.strictEqual(err.message, 'could not format response body');
        assert.strictEqual(err.jse_info.formatter, 'json');
        assert.ok(err.jse_cause instanceof Error);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('throws when body contains a BigInt', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }
        assert.throws(function () {
            formatJSON(req, res, { n: BigInt(1) });
        }, errors.InternalServerError);
    });

    it('uses toJSON when provided', function () {
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"x":1}');
    });
});
