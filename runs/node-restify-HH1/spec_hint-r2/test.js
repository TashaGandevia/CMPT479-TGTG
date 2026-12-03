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

    it('should stringify an object body and return it', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);
        assert.strictEqual(result, JSON.stringify(body));
    });

    it('should set the Content-Length header to the byte length', function () {
        var body = { hello: 'world' };
        var result = formatJSON(req, res, body);
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should compute byte length for multi-byte characters', function () {
        var body = { s: 'héllo ☃ 😀' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(JSON.stringify(body));
        assert.ok(expected > result.length);
        assert.strictEqual(res.setHeader.firstCall.args[1], expected);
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

    it('should format primitive bodies', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, 'str'), '"str"');
        assert.strictEqual(formatJSON(req, res, true), 'true');
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, 0), '0');
        assert.strictEqual(formatJSON(req, res, ''), '""');
    });

    it('should format arrays', function () {
        assert.strictEqual(formatJSON(req, res, [1, 'a', null]), '[1,"a",null]');
        assert.ok(res.setHeader.calledWith('Content-Length', 11));
    });

    it('should honor toJSON on the body', function () {
        var body = {
            toJSON: function () {
                return { custom: true };
            }
        };
        assert.strictEqual(formatJSON(req, res, body), '{"custom":true}');
    });

    it('should throw InternalServerError for circular structures', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.message, 'could not format response body');
            assert.ok(err.jse_cause instanceof Error);
            assert.strictEqual(err.jse_info.formatter, 'json');
            return true;
        });
    });

    it('should not set the header when formatting fails', function () {
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON(req, res, body);
        });
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should wrap errors thrown by toJSON', function () {
        var cause = new Error('boom');
        var body = {
            toJSON: function () {
                throw cause;
            }
        };

        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.jse_cause, cause);
            return true;
        });
    });

    it('should throw for BigInt values that cannot be serialized', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }
        assert.throws(function () {
            formatJSON(req, res, { n: BigInt(1) });
        }, function (err) {
            return err instanceof errors.InternalServerError;
        });
    });

    it('should propagate errors thrown by res.setHeader', function () {
        res.setHeader = function () {
            throw new Error('header fail');
        };
        assert.throws(function () {
            formatJSON(req, res, { a: 1 });
        }, /header fail/);
    });
});
