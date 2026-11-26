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

    it('sets Content-Length header to the byte length of the string', function () {
        var res = makeRes();
        formatText({}, res, 'hello');

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('uses byte length rather than character length for multibyte chars', function () {
        var res = makeRes();
        var body = 'héllo €'; // h(1) é(2) l(1) l(1) o(1) space(1) €(3) = 10
        var result = formatText({}, res, body);

        assert.strictEqual(result, body);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 10));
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

    it('converts an object body using its toString method', function () {
        var res = makeRes();
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText({}, res, body);

        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('converts a Buffer body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffer data'));

        assert.strictEqual(result, 'buffer data');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 11));
    });

    it('converts an Error body to its string form', function () {
        var res = makeRes();
        var result = formatText({}, res, new Error('boom'));

        assert.strictEqual(result, 'Error: boom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 11));
    });

    it('converts an array body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, [1, 2, 3]);

        assert.strictEqual(result, '1,2,3');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('does not use the req argument', function () {
        var res = makeRes();
        var result = formatText(null, res, 'abc');

        assert.strictEqual(result, 'abc');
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

    it('propagates errors thrown by res.setHeader', function () {
        var res = {
            setHeader: sinon.stub().throws(new Error('header fail'))
        };

        assert.throws(function () {
            formatText({}, res, 'abc');
        }, /header fail/);
    });
});
