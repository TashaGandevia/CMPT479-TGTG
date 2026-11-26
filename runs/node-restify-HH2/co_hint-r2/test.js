'use strict';

var assert = require('assert');
var sinon = require('sinon');

var formatText = require('../lib/formatters/text.js');

describe('formatText', function () {
    var req;
    var res;

    beforeEach(function () {
        req = {};
        res = {
            setHeader: sinon.spy()
        };
    });

    it('returns a string body unchanged', function () {
        var result = formatText(req, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length header to the byte length of the string', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('returns an empty string and sets Content-Length 0 for empty string', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 0));
    });

    it('uses byte length rather than character length for multibyte characters', function () {
        var body = 'h\u00e9llo \u20ac'; // é = 2 bytes, € = 3 bytes
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(body.length, 7);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', Buffer.byteLength(body)));
        assert.strictEqual(Buffer.byteLength(body), 10);
    });

    it('converts a number body to a string', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('converts an object body using its toString', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('converts a Buffer body to its string representation', function () {
        var result = formatText(req, res, Buffer.from('buffer data'));
        assert.strictEqual(result, 'buffer data');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 11));
    });

    it('converts an Error body to its string form', function () {
        var err = new Error('boom');
        var result = formatText(req, res, err);
        assert.strictEqual(result, 'Error: boom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 11));
    });

    it('converts a plain object to "[object Object]"', function () {
        var result = formatText(req, res, {});
        assert.strictEqual(result, '[object Object]');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 15));
    });

    it('throws a TypeError when body is null', function () {
        assert.throws(function () {
            formatText(req, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('throws a TypeError when body is undefined', function () {
        assert.throws(function () {
            formatText(req, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('does not use the req argument', function () {
        var result = formatText(undefined, res, 'abc');
        assert.strictEqual(result, 'abc');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 3));
    });

    it('propagates errors thrown by res.setHeader', function () {
        res.setHeader = sinon.stub().throws(new Error('header failure'));
        assert.throws(function () {
            formatText(req, res, 'x');
        }, /header failure/);
    });
});
