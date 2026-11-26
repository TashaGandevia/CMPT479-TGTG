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

    it('returns "null" for undefined body', function () {
        var res = makeRes();
        var result = formatJSON({}, res, undefined);
        assert.strictEqual(result, 'null');
        assert(res.setHeader.calledOnce);
        assert(res.setHeader.calledWithExactly('Content-Length', 4));
    });

    it('returns "null" for null body', function () {
        var res = makeRes();
        var result = formatJSON({}, res, null);
        assert.strictEqual(result, 'null');
        assert(res.setHeader.calledWithExactly('Content-Length', 4));
    });

    it('sets Content-Length to the byte length of the output', function () {
        var res = makeRes();
        var result = formatJSON({}, res, { a: 1 });
        assert(res.setHeader.calledOnce);
        assert(
            res.setHeader.calledWithExactly(
                'Content-Length',
                Buffer.byteLength(result)
            )
        );
        assert.strictEqual(Buffer.byteLength(result), 7);
    });

    it('computes Content-Length in bytes for multi-byte characters', function () {
        var res = makeRes();
        var result = formatJSON({}, res, 'é€😀');
        var expected = Buffer.byteLength(result);
        assert(expected > result.length);
        assert(res.setHeader.calledWithExactly('Content-Length', expected));
    });

    it('throws InternalServerError for circular structures', function () {
        var res = makeRes();
        var body = {};
        body.self = body;

        var err;
        try {
            formatJSON({}, res, body);
        } catch (e) {
            err = e;
        }
        assert(err, 'expected an error to be thrown');
        assert(err instanceof errors.InternalServerError);
        assert.strictEqual(err.message, 'could not format response body');
        assert.strictEqual(err.statusCode, 500);
        assert(err.jse_cause instanceof Error);
        assert.deepStrictEqual(
            errors.info(err) && errors.info(err).formatter,
            'json'
        );
        assert(res.setHeader.notCalled);
    });

    it('throws InternalServerError when toJSON throws', function () {
        var res = makeRes();
        var cause = new Error('boom');
        var body = {
            toJSON: function () {
                throw cause;
            }
        };

        assert.throws(
            function () {
                formatJSON({}, res, body);
            },
            function (err) {
                return (
                    err instanceof errors.InternalServerError &&
                    err.jse_cause === cause
                );
            }
        );
        assert(res.setHeader.notCalled);
    });

    it('respects toJSON on the body', function () {
        var res = makeRes();
        var body = {
            toJSON: function () {
                return { x: 1 };
            }
        };
        assert.strictEqual(formatJSON({}, res, body), '{"x":1}');
    });
});
