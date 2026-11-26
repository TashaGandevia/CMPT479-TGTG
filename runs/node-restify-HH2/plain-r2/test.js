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

    it('should return a string body unchanged', function () {
        var result = formatText(req, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('should set the Content-Length header to the byte length of the body', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should compute Content-Length in bytes, not characters, for multibyte strings', function () {
        var body = 'h\u00e9llo \u20ac';
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('should handle an empty string body', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.strictEqual(res.setHeader.firstCall.args[1], 0);
    });

    it('should convert a number body to a string', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should convert an object body using toString()', function () {
        var result = formatText(req, res, { a: 1 });
        assert.strictEqual(result, '[object Object]');
        assert.strictEqual(res.setHeader.firstCall.args[1], 15);
    });

    it('should use a custom toString() of the body', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 6);
    });

    it('should convert a Buffer body to a string', function () {
        var result = formatText(req, res, Buffer.from('buffer body'));
        assert.strictEqual(result, 'buffer body');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('should convert an Error body to its string representation', function () {
        var result = formatText(req, res, new Error('boom'));
        assert.strictEqual(result, 'Error: boom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('should throw when body is null', function () {
        assert.throws(function () {
            formatText(req, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('should throw when body is undefined', function () {
        assert.throws(function () {
            formatText(req, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('should not require req to be defined', function () {
        var result = formatText(undefined, res, 'abc');
        assert.strictEqual(result, 'abc');
    });
});
