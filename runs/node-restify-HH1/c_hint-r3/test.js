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
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should set Content-Length header to the byte length', function () {
        var body = { a: 1 };
        var result = formatJSON(req, res, body);
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should use byte length, not character length, for multibyte chars', function () {
        var body = { s: '\u00e9\u4e2d\u6587' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(JSON.stringify(body));
        assert.ok(expected > result.length);
        assert.strictEqual(res.setHeader.firstCall.args[1], expected);
    });

    it('should return "null" when body is undefined', function () {
        var result = formatJSON(req, res, undefined);
        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.calledOnce, true);
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            4
        ]);
    });

    it('should return "null" when body is omitted', function () {
        var result = formatJSON(req, res);
        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should stringify null as "null"', function () {
        var result = formatJSON(req, res, null);
        assert.strictEqual(result, 'null');
        assert.strictEqual(res.setHeader.firstCall.args[1], 4);
    });

    it('should stringify primitives', function () {
        assert.strictEqual(formatJSON(req, res, 42), '42');
        assert.strictEqual(formatJSON(req, res, true), 'true');
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, 'hi'), '"hi"');
        assert.strictEqual(formatJSON(req, res, 0), '0');
        assert.strictEqual(formatJSON(req, res, ''), '""');
    });

    it('should stringify arrays', function () {
        assert.strictEqual(formatJSON(req, res, [1, 'a', null]), '[1,"a",null]');
    });

    it('should respect toJSON on the body', function () {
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
            assert.strictEqual(err.statusCode, 500);
            assert.ok(err.jse_cause instanceof Error);
            assert.ok(err.jse_cause instanceof TypeError);
            assert.deepStrictEqual(err.jse_info, { formatter: 'json' });
            return true;
        });
    });

    it('should not set Content-Length when stringify fails', function () {
        var body = {};
        body.self = body;
        try {
            formatJSON(req, res, body);
        } catch (e) {
            // expected
        }
        assert.strictEqual(res.setHeader.called, false);
    });

    it('should throw InternalServerError for BigInt values', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }
        assert.throws(function () {
            formatJSON(req, res, { n: BigInt(1) });
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.message, 'could not format response body');
            return true;
        });
    });

    it('should wrap errors thrown by toJSON', function () {
        var boom = new Error('boom');
        var body = {
            toJSON: function () {
                throw boom;
            }
        };
        assert.throws(function () {
            formatJSON(req, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.jse_cause, boom);
            return true;
        });
    });

    it('should return a string', function () {
        assert.strictEqual(typeof formatJSON(req, res, { a: 1 }), 'string');
    });
});
