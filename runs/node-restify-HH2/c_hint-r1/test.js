'use strict';

var assert = require('assert');
var sinon = require('sinon');

var formatText = require('../lib/formatters/text.js');

describe('formatText', function () {
    function makeRes() {
        return {
            setHeader: sinon.stub()
        };
    }

    it('returns a string body unchanged', function () {
        var res = makeRes();
        var result = formatText({}, res, 'hello world');

        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length to the byte length of a string body', function () {
        var res = makeRes();
        formatText({}, res, 'hello');

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('uses byte length (not character length) for multi-byte characters', function () {
        var res = makeRes();
        var body = 'h\u00e9llo \u20ac'; // é = 2 bytes, € = 3 bytes
        var result = formatText({}, res, body);

        assert.strictEqual(result, body);
        assert.ok(
            res.setHeader.calledWithExactly(
                'Content-Length',
                Buffer.byteLength(body)
            )
        );
        assert.notStrictEqual(Buffer.byteLength(body), body.length);
    });

    it('handles an empty string body', function () {
        var res = makeRes();
        var result = formatText({}, res, '');

        assert.strictEqual(result, '');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 0));
    });

    it('converts a number body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, 12345);

        assert.strictEqual(result, '12345');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('converts a Buffer body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffered'));

        assert.strictEqual(result, 'buffered');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 8));
    });

    it('uses the toString of an object body', function () {
        var res = makeRes();
        var result = formatText({}, res, {
            toString: function () {
                return 'custom';
            }
        });

        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('converts a plain object to "[object Object]"', function () {
        var res = makeRes();
        var result = formatText({}, res, { a: 1 });

        assert.strictEqual(result, '[object Object]');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 15));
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

    it('does not use the req argument', function () {
        var res = makeRes();
        var result = formatText(null, res, 'abc');

        assert.strictEqual(result, 'abc');
    });
});
