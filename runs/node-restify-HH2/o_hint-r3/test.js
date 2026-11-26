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

    it('sets Content-Length to the byte length of a string body', function () {
        var res = makeRes();
        formatText({}, res, 'hello');

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('uses byte length rather than character length for multibyte characters', function () {
        var res = makeRes();
        var body = 'h\u00e9llo \u20ac'; // é = 2 bytes, € = 3 bytes
        var result = formatText({}, res, body);

        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('handles an empty string body', function () {
        var res = makeRes();
        var result = formatText({}, res, '');

        assert.strictEqual(result, '');
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 0);
    });

    it('converts a number body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, 12345);

        assert.strictEqual(result, '12345');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('converts a Buffer body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffer body'));

        assert.strictEqual(result, 'buffer body');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('uses the object toString for object bodies', function () {
        var res = makeRes();
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText({}, res, body);

        assert.strictEqual(result, 'custom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 6);
    });

    it('converts an array body using its toString', function () {
        var res = makeRes();
        var result = formatText({}, res, [1, 2, 3]);

        assert.strictEqual(result, '1,2,3');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('throws a TypeError when body is null and does not set a header', function () {
        var res = makeRes();

        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('throws a TypeError when body is undefined and does not set a header', function () {
        var res = makeRes();

        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('does not use the req argument', function () {
        var res = makeRes();
        var result = formatText(null, res, 'abc');

        assert.strictEqual(result, 'abc');
        assert.strictEqual(res.setHeader.firstCall.args[1], 3);
    });
});
