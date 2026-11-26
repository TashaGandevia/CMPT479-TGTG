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

    it('serializes an array', function () {
        var res = makeRes();
        var result = formatJSON({}, res, [1, 2, 3]);
        assert.strictEqual(result, '[1,2,3]');
    });

    it('serializes a string with quotes', function () {
        var res = makeRes();
        var result = formatJSON({}, res, 'hello');
        assert.strictEqual(result, '"hello"');
    });

    it('serializes a number', function () {
        var res = makeRes();
        assert.strictEqual(formatJSON({}, res, 42), '42');
    });

    it('serializes a boolean', function () {
        var res = makeRes();
        assert.strictEqual(formatJSON({}, res, false), 'false');
    });

    it('serializes null as "null"', function () {
        var res = makeRes();
        assert.strictEqual(formatJSON({}, res, null), 'null');
        sinon.assert.calledWith(res.setHeader, 'Content-Length', 4);
    });

    it('returns "null" when body is undefined', function () {
        var res = makeRes();
        var result = formatJSON({}, res, undefined);
        assert.strictEqual(result, 'null');
        sinon.assert.calledOnce(res.setHeader);
        sinon.assert.calledWith(res.setHeader, 'Content-Length', 4);
    });

    it('sets Content-Length header to the byte length of the output', function () {
        var res = makeRes();
        var result = formatJSON({}, res, { a: 1 });
        sinon.assert.calledOnce(res.setHeader);
        sinon.assert.calledWithExactly(
            res.setHeader,
            'Content-Length',
            Buffer.byteLength(result)
        );
        assert.strictEqual(res.setHeader.firstCall.args[1], 7);
    });

    it('uses byte length rather than character length for multibyte characters', function () {
        var res = makeRes();
        var result = formatJSON({}, res, 'é€');
        assert.strictEqual(result, '"é€"');
        // 2 quotes + 2 bytes (é) + 3 bytes (€) = 7
        sinon.assert.calledWith(res.setHeader, 'Content-Length', 7);
        assert.notStrictEqual(result.length, 7);
    });

    it('respects toJSON on the body', function () {
        var res = makeRes();
        var body = {
            toJSON: function () {
                return { custom: true };
            }
        };
        assert.strictEqual(formatJSON({}, res, body), '{"custom":true}');
    });

    it('throws InternalServerError for circular structures', function () {
        var res = makeRes();
        var body = {};
        body.self = body;

        assert.throws(function () {
            formatJSON({}, res, body);
        }, function (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.strictEqual(err.message, 'could not format response body');
            assert.strictEqual(err.statusCode, 500);
            return true;
        });
        sinon.assert.notCalled(res.setHeader);
    });

    it('includes cause and formatter info on the thrown error', function () {
        var res = makeRes();
        var body = {};
        body.self = body;

        try {
            formatJSON({}, res, body);
            assert.fail('should have thrown');
        } catch (err) {
            assert.ok(err instanceof errors.InternalServerError);
            assert.ok(err.jse_cause instanceof Error);
            assert.deepStrictEqual(errors.info(err), { formatter: 'json' });
        }
    });

    it('throws InternalServerError when toJSON throws', function () {
        var res = makeRes();
        var body = {
            toJSON: function () {
                throw new Error('boom');
            }
        };
        assert.throws(function () {
            formatJSON({}, res, body);
        }, function (err) {
            return err instanceof errors.InternalServerError;
        });
        sinon.assert.notCalled(res.setHeader);
    });

    it('throws InternalServerError for BigInt values', function () {
        if (typeof BigInt === 'undefined') {
            return;
        }
        var res = makeRes();
        assert.throws(function () {
            formatJSON({}, res, { n: BigInt(1) });
        }, function (err) {
            return err instanceof errors.InternalServerError;
        });
    });
});
