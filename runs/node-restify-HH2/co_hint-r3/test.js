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

    it('returns a string body unchanged', function () {
        var res = makeRes();
        var result = formatText({}, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length header to the byte length of the string', function () {
        var res = makeRes();
        formatText({}, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('uses byte length, not character length, for multi-byte strings', function () {
        var res = makeRes();
        var body = 'h\u00e9llo \u20ac';
        var result = formatText({}, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('handles empty string and sets Content-Length to 0', function () {
        var res = makeRes();
        var result = formatText({}, res, '');
        assert.strictEqual(result, '');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            0
        ]);
    });

    it('converts numbers to strings', function () {
        var res = makeRes();
        var result = formatText({}, res, 12345);
        assert.strictEqual(result, '12345');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('converts objects using toString', function () {
        var res = makeRes();
        var result = formatText({}, res, { a: 1 });
        assert.strictEqual(result, '[object Object]');
        assert.strictEqual(res.setHeader.firstCall.args[1], 15);
    });

    it('converts a Buffer body to its string content', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffer data'));
        assert.strictEqual(result, 'buffer data');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('uses a custom toString when provided', function () {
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

    it('throws when body is null', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('throws when body is undefined', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('does not require req to be meaningful', function () {
        var res = makeRes();
        var result = formatText(null, res, 'abc');
        assert.strictEqual(result, 'abc');
    });
});
