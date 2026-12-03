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
            setHeader: sinon.spy()
        };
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

    it('should set Content-Length header to byte length of output', function () {
        var body = { hello: 'world' };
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
        assert.ok(res.setHeader.calledOnce);
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should return "null" when body is omitted', function () {
        var result = formatJSON(req, res);

        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should stringify null as "null"', function () {
        var result = formatJSON(req, res, null);

        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should stringify primitives', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, true), 'true');
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, 'str'), '"str"');
    });

    it('should stringify arrays', function () {
        assert.strictEqual(formatJSON(req, res, [1, 'a', null]), '[1,"a",null]');
    });

    it('should compute Content-Length in bytes for multibyte characters', function () {
        var body = { text: 'héllo ✓ 😀' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(JSON.stringify(body));

        assert.ok(expected > result.length);
        assert.ok(res.setHeader.calledWith('Content-Length', expected));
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

        try {
            formatJSON(req, res, body);
            assert.fail('should have thrown');
        } catch (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.ok(err.jse_cause instanceof Error);
            assert.ok(err.jse_cause instanceof TypeError);
            assert.deepStrictEqual(errors.info(err), { formatter: 'json' });
        }
    });

    it('should not set Content-Length when stringify fails', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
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
            return err instanceof errors.InternalServerError;
        });
    });

    it('should respect toJSON on the body', function () {
        var body = {
            toJSON: function () {
                return { custom: true };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"custom":true}');
    });

    it('should return undefined-stringified values as the string result of JSON.stringify', function () {
        // JSON.stringify(function) returns undefined; Buffer.byteLength(undefined) throws
        assert.throws(function () {
            formatJSON(req, res, function () {});
        }, TypeError);
    });
});
