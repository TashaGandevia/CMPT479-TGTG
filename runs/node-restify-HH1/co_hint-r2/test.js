var assert = require('assert');
var sinon = require('sinon');
var errors = require('restify-errors');

var formatJSON = require('../lib/formatters/json.js');

describe('formatJSON', function () {
    function makeRes() {
        return { setHeader: sinon.spy() };
    }

    it('serializes an object to JSON and returns the string', function () {
        var res = makeRes();
        var out = formatJSON({}, res, { a: 1, b: 'x' });
        assert.strictEqual(out, '{"a":1,"b":"x"}');
    });

    it('sets Content-Length to the byte length of the output', function () {
        var res = makeRes();
        var out = formatJSON({}, res, { a: 1 });
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(out)
        );
    });

    it('uses byte length, not character length, for multibyte chars', function () {
        var res = makeRes();
        var out = formatJSON({}, res, { s: '€' });
        assert.strictEqual(out, '{"s":"€"}');
        assert.strictEqual(res.setHeader.firstCall.args[1], 9);
        assert.notStrictEqual(res.setHeader.firstCall.args[1], out.length);
    });

    it('returns "null" when body is undefined', function () {
        var res = makeRes();
        var out = formatJSON({}, res, undefined);
        assert.strictEqual(out, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('returns "null" when body is null', function () {
        var res = makeRes();
        var out = formatJSON({}, res, null);
        assert.strictEqual(out, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('serializes arrays, strings, numbers and booleans', function () {
        assert.strictEqual(formatJSON({}, makeRes(), [1, 2]), '[1,2]');
        assert.strictEqual(formatJSON({}, makeRes(), 'hi'), '"hi"');
        assert.strictEqual(formatJSON({}, makeRes(), 5), '5');
        assert.strictEqual(formatJSON({}, makeRes(), false), 'false');
    });

    it('throws InternalServerError for circular structures', function () {
        var res = makeRes();
        var body = {};
        body.self = body;
        var err;
        try {
            formatJSON({}, res, body);
        } catch (e) {
            err = e;
        }
        assert.ok(err, 'expected an error to be thrown');
        assert.ok(err instanceof errors.InternalServerError);
        assert.strictEqual(err.message, 'could not format response body');
        assert.strictEqual(err.jse_info.formatter, 'json');
        assert.ok(err.jse_cause instanceof Error);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('throws InternalServerError when toJSON throws', function () {
        var res = makeRes();
        var cause = new Error('boom');
        var body = {
            toJSON: function () {
                throw cause;
            }
        };
        assert.throws(function () {
            formatJSON({}, res, body);
        }, function (err) {
            return (
                err instanceof errors.InternalServerError &&
                err.jse_cause === cause
            );
        });
        assert.strictEqual(res.setHeader.callCount, 0);
    });
});
