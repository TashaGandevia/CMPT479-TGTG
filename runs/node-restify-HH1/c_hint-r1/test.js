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
        res = { setHeader: sinon.stub() };
    });

    it('should stringify an object body', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);
        assert.strictEqual(result, JSON.stringify(body));
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should set Content-Length header to the byte length of data', function () {
        var body = { a: 'hello' };
        var result = formatJSON(req, res, body);
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should use byte length rather than character length for multibyte characters', function () {
        var body = { s: '日本語✓' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(JSON.stringify(body));
        assert.ok(expected > result.length);
        assert.strictEqual(res.setHeader.firstCall.args[1], expected);
    });

    it('should return "null" when body is undefined', function () {
        var result = formatJSON(req, res, undefined);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should return "null" when body is null', function () {
        var result = formatJSON(req, res, null);
        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should stringify string bodies with quotes', function () {
        var result = formatJSON(req, res, 'abc');
        assert.strictEqual(result, '"abc"');
        assert.ok(res.setHeader.calledWith('Content-Length', 5));
    });

    it('should stringify number and boolean bodies', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, 0), '0');
    });

    it('should stringify arrays', function () {
        assert.strictEqual(formatJSON(req, res, [1, 'a']), '[1,"a"]');
    });

    it('should throw InternalServerError for circular structures', function () {
        var body = {};
        body.self = body;

        try {
            formatJSON(req, res, body);
            assert.fail('should have thrown');
        } catch (e) {
            assert.ok(e instanceof errors.InternalServerError);
            assert.strictEqual(e.message, 'could not format response body');
            assert.strictEqual(e.statusCode, 500);
            assert.ok(e.jse_cause instanceof Error);
            assert.deepStrictEqual(
                errors.info ? errors.info(e) : e.jse_info,
                { formatter: 'json' }
            );
        }
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should throw when body contains a BigInt', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }
        assert.throws(function () {
            formatJSON(req, res, { n: BigInt(1) });
        }, function (e) {
            return e instanceof errors.InternalServerError;
        });
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should honor toJSON on the body', function () {
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"x":1}');
    });
});
