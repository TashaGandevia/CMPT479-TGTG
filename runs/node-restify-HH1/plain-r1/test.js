'use strict';

var assert = require('assert');
var sinon = require('sinon');
var errors = require('restify-errors');

var formatJSON = require('../lib/formatters/json.js');

describe('formatJSON', function () {
    function makeRes() {
        return {
            setHeader: sinon.spy()
        };
    }

    it('should stringify an object body', function () {
        var res = makeRes();
        var body = { a: 1, b: 'two', c: [1, 2, 3] };
        var result = formatJSON({}, res, body);

        assert.strictEqual(result, JSON.stringify(body));
        assert.deepStrictEqual(JSON.parse(result), body);
    });

    it('should set Content-Length header to the byte length of the data', function () {
        var res = makeRes();
        var body = { a: 1 };
        var result = formatJSON({}, res, body);

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should return "null" when body is undefined', function () {
        var res = makeRes();
        var result = formatJSON({}, res, undefined);

        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledOnce);
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should return "null" when body is null', function () {
        var res = makeRes();
        var result = formatJSON({}, res, null);

        assert.strictEqual(result, 'null');
        assert.ok(res.setHeader.calledWith('Content-Length', 4));
    });

    it('should stringify primitive bodies', function () {
        var res = makeRes();
        assert.strictEqual(formatJSON({}, res, 42), '42');
        assert.strictEqual(formatJSON({}, res, true), 'true');
        assert.strictEqual(formatJSON({}, res, 'hi'), '"hi"');
    });

    it('should compute Content-Length in bytes for multibyte characters', function () {
        var res = makeRes();
        var body = { s: '\u00e9\u20ac' };
        var result = formatJSON({}, res, body);

        assert.ok(Buffer.byteLength(result) > result.length);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(result)
        );
    });

    it('should throw InternalServerError on circular bodies', function () {
        var res = makeRes();
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON({}, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.message, 'could not format response body');
            assert.ok(err.jse_cause instanceof Error);
            assert.strictEqual(
                errors.info(err).formatter,
                'json'
            );
            return true;
        });

        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should propagate errors thrown by toJSON as InternalServerError', function () {
        var res = makeRes();
        var body = {
            toJSON: function () {
                throw new Error('boom');
            }
        };

        assert.throws(function () {
            formatJSON({}, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.jse_cause.message, 'boom');
            return true;
        });
    });
});
