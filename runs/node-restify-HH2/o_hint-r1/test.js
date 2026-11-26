'use strict';

var assert = require('assert');
var sinon = require('sinon');

var formatText = require('../lib/formatters/text.js');

describe('formatText', function () {
    function makeRes() {
        return {
            setHeader: sinon.spy()
        };
    }

    it('returns the string unchanged for a string body', function () {
        var res = makeRes();
        var result = formatText({}, res, 'hello world');

        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length to the byte length of the string', function () {
        var res = makeRes();
        formatText({}, res, 'hello');

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('uses byte length, not character length, for multibyte chars', function () {
        var res = makeRes();
        var body = 'h\u00e9llo \u20ac'; // é = 2 bytes, € = 3 bytes
        var result = formatText({}, res, body);

        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('handles empty string body', function () {
        var res = makeRes();
        var result = formatText({}, res, '');

        assert.strictEqual(result, '');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            0
        ]);
    });

    it('converts a number body to string', function () {
        var res = makeRes();
        var result = formatText({}, res, 12345);

        assert.strictEqual(result, '12345');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('converts an object body using its toString', function () {
        var res = makeRes();
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText({}, res, body);

        assert.strictEqual(result, 'custom');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            6
        ]);
    });

    it('converts a Buffer body to its string content', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffered'));

        assert.strictEqual(result, 'buffered');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            8
        ]);
    });

    it('converts an Error body to its string representation', function () {
        var res = makeRes();
        var err = new Error('boom');
        var result = formatText({}, res, err);

        assert.strictEqual(result, 'Error: boom');
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength('Error: boom')
        );
    });

    it('throws a TypeError when body is null', function () {
        var res = makeRes();

        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('throws a TypeError when body is undefined', function () {
        var res = makeRes();

        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('does not require req to be used', function () {
        var res = makeRes();
        var result = formatText(null, res, 'x');

        assert.strictEqual(result, 'x');
    });
});
