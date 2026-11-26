'use strict';

var assert = require('assert');
var sinon = require('sinon');
var errors = require('restify-errors');

var formatJSON = require('../lib/formatters/json.js');

describe('formatJSON', function () {
    function makeRes() {
        return { setHeader: sinon.spy() };
    }

    it('serializes an object to a JSON string', function () {
        var res = makeRes();
        var result = formatJSON({}, res, { a: 1, b: 'two' });
        assert.strictEqual(result, '{"a":1,"b":"two"}');
    });

    it('serializes arrays', function () {
        var res = makeRes();
        var result = formatJSON({}, res, [1, 2, 3]);
        assert.strictEqual(result, '[1,2,3]');
    });

    it('serializes strings with quotes', function () {
        var res = makeRes();
        var result = formatJSON({}, res, 'hello');
        assert.strictEqual(result, '"hello"');
    });

    it('serializes numbers and booleans', function () {
        assert.strictEqual(formatJSON({}, makeRes(), 42), '42');
        assert.strictEqual(formatJSON({}, makeRes(), false), 'false');
    });

    it('returns "null" when body is undefined', function () {
        var res = makeRes();
        var result = formatJSON({}, res, undefined);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledOnce);
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('returns "null" when body is null', function () {
        var res = makeRes();
        var result = formatJSON({}, res, null);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('sets Content-Length to the byte length of the output', function () {
        var res = makeRes();
        var result = formatJSON({}, res, { a: 1 });
        assert.ok(res.setHeader.calledOnce);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
        assert.strictEqual(res.setHeader.firstCall.args[1], 7);
    });

    it('uses byte length rather than character length for multibyte chars', function () {
        var res = makeRes();
        var result = formatJSON({}, res, 'é€');
        assert.strictEqual(result, '"é€"');
        // 2 quotes + 2 bytes (é) + 3 bytes (€) = 7
        assert.strictEqual(res.setHeader.firstCall.args[1], 7);
        assert.notStrictEqual(res.setHeader.firstCall.args[1], result.length);
    });

    it('honors toJSON on the body', function () {
        var res = makeRes();
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        assert.strictEqual(formatJSON({}, res, body), '{"x":1}');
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
        assert.strictEqual(err.statusCode, 500);
        assert.ok(err.jse_cause instanceof Error);
        assert.deepStrictEqual(err.jse_info, { formatter: 'json' });
        assert.ok(res.setHeader.notCalled);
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
        assert.ok(res.setHeader.notCalled);
    });
});
