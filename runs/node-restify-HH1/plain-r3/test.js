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
        res = {
            setHeader: sinon.stub()
        };
    });

    it('should stringify an object body', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);

        assert.strictEqual(result, JSON.stringify(body));
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should set Content-Length header to byte length of output', function () {
        var body = { a: 'hello' };
        var result = formatJSON(req, res, body);

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should compute Content-Length in bytes, not characters', function () {
        var body = { text: 'héllo €' };
        var result = formatJSON(req, res, body);

        assert.ok(Buffer.byteLength(result) > result.length);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should return "null" when body is undefined', function () {
        var result = formatJSON(req, res, undefined);

        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should return "null" when body is null', function () {
        var result = formatJSON(req, res, null);

        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should format string body as a JSON string', function () {
        var result = formatJSON(req, res, 'abc');

        assert.strictEqual(result, '"abc"');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should format number and boolean bodies', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, 0), '0');
    });

    it('should format an array body', function () {
        var result = formatJSON(req, res, [1, 'a', null]);

        assert.strictEqual(result, '[1,"a",null]');
    });

    it('should use toJSON when available', function () {
        var body = {
            toJSON: function () {
                return { custom: true };
            }
        };
        var result = formatJSON(req, res, body);

        assert.strictEqual(result, '{"custom":true}');
    });

    it('should throw InternalServerError on circular structures', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.statusCode, 500);
            assert.strictEqual(err.message, 'could not format response body');
            assert.ok(err.jse_cause instanceof Error);
            assert.ok(err.jse_info);
            assert.strictEqual(err.jse_info.formatter, 'json');
            return true;
        });
    });

    it('should not set Content-Length when formatting fails', function () {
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
});
