'use strict';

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

    it('should stringify an object body', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);

        assert.strictEqual(result, JSON.stringify(body));
    });

    it('should set the Content-Length header to the byte length', function () {
        var body = { a: 1 };
        var result = formatJSON(req, res, body);

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should use byte length rather than character length for multibyte characters', function () {
        var body = { s: '\u00e9\u20ac\ud83d\ude00' };
        var result = formatJSON(req, res, body);

        assert.strictEqual(result, JSON.stringify(body));
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
        assert.ok(res.setHeader.firstCall.args[1] > result.length);
    });

    it('should return "null" when body is undefined', function () {
        var result = formatJSON(req, res, undefined);

        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should return "null" when body is not provided', function () {
        var result = formatJSON(req, res);

        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should stringify null as "null"', function () {
        var result = formatJSON(req, res, null);

        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should stringify primitive values', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, 'hi'), '"hi"');
        assert.strictEqual(formatJSON(req, res, true), 'true');
        assert.strictEqual(formatJSON(req, res, false), 'false');
    });

    it('should set correct Content-Length for a string body', function () {
        var result = formatJSON(req, res, 'hi');

        assert.strictEqual(result, '"hi"');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should use toJSON when present', function () {
        var body = {
            toJSON: function () {
                return { custom: true };
            }
        };
        var result = formatJSON(req, res, body);

        assert.strictEqual(result, '{"custom":true}');
    });

    it('should throw InternalServerError for circular structures', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.message, 'could not format response body');
            assert.strictEqual(err.statusCode, 500);
            return true;
        });
    });

    it('should include cause and info in the thrown error', function () {
        var body = {};
        body.self = body;
        var caught;

        try {
            formatJSON(req, res, body);
        } catch (e) {
            caught = e;
        }

        assert.ok(caught);
        assert.ok(caught.jse_cause instanceof Error);
        assert.ok(caught.jse_cause instanceof TypeError);
        assert.deepStrictEqual(errors.info(caught), { formatter: 'json' });
    });

    it('should not set the Content-Length header when stringify fails', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
        });
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should throw InternalServerError when toJSON throws', function () {
        var body = {
            toJSON: function () {
                throw new Error('boom');
            }
        };

        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.jse_cause.message, 'boom');
            return true;
        });
    });

    it('should throw for BigInt values', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }

        assert.throws(function () {
            formatJSON(req, res, { n: BigInt(1) });
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            return true;
        });
    });
});
