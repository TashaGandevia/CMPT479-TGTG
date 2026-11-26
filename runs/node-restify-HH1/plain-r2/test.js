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

    it('should stringify an object body', function () {
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON(req, res, body);
        assert.strictEqual(result, JSON.stringify(body));
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should stringify an array body', function () {
        var result = formatJSON(req, res, [1, 'a', null]);
        assert.strictEqual(result, '[1,"a",null]');
    });

    it('should stringify a string body', function () {
        var result = formatJSON(req, res, 'hello');
        assert.strictEqual(result, '"hello"');
    });

    it('should stringify a number body', function () {
        var result = formatJSON(req, res, 42);
        assert.strictEqual(result, '42');
    });

    it('should stringify a boolean body', function () {
        assert.strictEqual(formatJSON(req, res, false), 'false');
        assert.strictEqual(formatJSON(req, res, true), 'true');
    });

    it('should return "null" for a null body', function () {
        var result = formatJSON(req, res, null);
        assert.strictEqual(result, 'null');
    });

    it('should return "null" for an undefined body', function () {
        var result = formatJSON(req, res, undefined);
        assert.strictEqual(result, 'null');
        sinon.assert.calledOnce(res.setHeader);
        sinon.assert.calledWithExactly(res.setHeader, 'Content-Length', 4);
    });

    it('should set the Content-Length header to the data length', function () {
        var body = { a: 1 };
        var result = formatJSON(req, res, body);
        sinon.assert.calledOnce(res.setHeader);
        sinon.assert.calledWithExactly(
            res.setHeader,
            'Content-Length',
            Buffer.byteLength(result)
        );
    });

    it('should compute Content-Length in bytes, not characters', function () {
        var body = { s: 'héllo ✓ 😀' };
        var result = formatJSON(req, res, body);
        var expected = Buffer.byteLength(result);
        assert.ok(expected > result.length);
        sinon.assert.calledWithExactly(res.setHeader, 'Content-Length', expected);
    });

    it('should throw InternalServerError for circular structures', function () {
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
        assert.strictEqual(err.statusCode, 500);
        assert.ok(err.jse_cause instanceof Error);
        assert.deepStrictEqual(errors.info(err), { formatter: 'json' });
        sinon.assert.notCalled(res.setHeader);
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
            return err instanceof errors.InternalServerError &&
                err.jse_cause.message === 'boom';
        });
        sinon.assert.notCalled(res.setHeader);
    });

    it('should respect toJSON on the body', function () {
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        var result = formatJSON(req, res, body);
        assert.strictEqual(result, '{"x":1}');
    });
});
