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

    afterEach(function () {
        sinon.restore();
    });

    it('should stringify an object body', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);
        assert.strictEqual(result, JSON.stringify(body));
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should set Content-Length header to byte length of data', function () {
        var body = { a: 1 };
        var result = formatJSON(req, res, body);
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should return "null" when body is undefined', function () {
        var result = formatJSON(req, res, undefined);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledOnceWithExactly('Content-Length', 4));
    });

    it('should return "null" when body is null', function () {
        var result = formatJSON(req, res, null);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledOnceWithExactly('Content-Length', 4));
    });

    it('should stringify primitive bodies', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, true), 'true');
        assert.strictEqual(formatJSON(req, res, 'hi'), '"hi"');
    });

    it('should stringify an empty object and array', function () {
        assert.strictEqual(formatJSON(req, res, {}), '{}');
        assert.strictEqual(formatJSON(req, res, []), '[]');
    });

    it('should compute Content-Length in bytes for multibyte chars', function () {
        var body = { s: '€€é' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(result);
        assert.ok(expected > result.length);
        assert.strictEqual(res.setHeader.firstCall.args[1], expected);
    });

    it('should use toJSON if the body provides it', function () {
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"x":1}');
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
            assert.ok(err.jse_cause instanceof Error);
            assert.deepStrictEqual(err.jse_info, { formatter: 'json' });
            return true;
        });
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should throw InternalServerError for BigInt values', function () {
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

    it('should propagate errors thrown by toJSON as InternalServerError', function () {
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
});
