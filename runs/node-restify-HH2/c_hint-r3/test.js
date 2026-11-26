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

    it('returns the string body unchanged', function () {
        var res = makeRes();
        var result = formatText({}, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length to the byte length of a string body', function () {
        var res = makeRes();
        formatText({}, res, 'hello');
        assert.ok(res.setHeader.calledOnce);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('uses byte length rather than character length for multibyte characters', function () {
        var res = makeRes();
        var body = 'héllo €';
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

    it('converts an object body using its toString', function () {
        var res = makeRes();
        var body = {
            toString: function () {
                return 'custom-body';
            }
        };
        var result = formatText({}, res, body);
        assert.strictEqual(result, 'custom-body');
        assert.ok(
            res.setHeader.calledWithExactly('Content-Length', 'custom-body'.length)
        );
    });

    it('converts an Error body to its string form', function () {
        var res = makeRes();
        var result = formatText({}, res, new Error('boom'));
        assert.strictEqual(result, 'Error: boom');
        assert.ok(
            res.setHeader.calledWithExactly('Content-Length', 'Error: boom'.length)
        );
    });

    it('converts a Buffer body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffered'));
        assert.strictEqual(result, 'buffered');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 8));
    });

    it('converts an array body via toString', function () {
        var res = makeRes();
        var result = formatText({}, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('does not require req to be defined', function () {
        var res = makeRes();
        var result = formatText(undefined, res, 'abc');
        assert.strictEqual(result, 'abc');
    });

    it('throws a TypeError when body is null', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.ok(res.setHeader.notCalled);
    });

    it('throws a TypeError when body is undefined', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.ok(res.setHeader.notCalled);
    });

    it('propagates errors thrown by res.setHeader', function () {
        var res = {
            setHeader: sinon.stub().throws(new Error('header failure'))
        };
        assert.throws(function () {
            formatText({}, res, 'data');
        }, /header failure/);
    });
});
