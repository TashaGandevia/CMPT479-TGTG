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

    it('should set the Content-Length header for a string body', function () {
        formatText(req, res, 'hello');
        assert.ok(res.setHeader.calledOnce);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('should compute Content-Length in bytes, not characters', function () {
        var body = 'h\u00e9llo \u20ac'; // multi-byte characters
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.ok(
            res.setHeader.calledWithExactly(
                'Content-Length',
                Buffer.byteLength(body)
            )
        );
        assert.ok(Buffer.byteLength(body) > body.length);
    });

    it('should handle an empty string body', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 0));
    });

    it('should convert a number body to a string', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('should convert a Buffer body to a string', function () {
        var result = formatText(req, res, Buffer.from('buffer body'));
        assert.strictEqual(result, 'buffer body');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 11));
    });

    it('should use toString of an object body', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('should convert an array body using toString', function () {
        var result = formatText(req, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('should throw when body is null', function () {
        assert.throws(function () {
            formatText(req, res, null);
        }, TypeError);
        assert.ok(res.setHeader.notCalled);
    });

    it('should throw when body is undefined', function () {
        assert.throws(function () {
            formatText(req, res, undefined);
        }, TypeError);
        assert.ok(res.setHeader.notCalled);
    });

    it('should always return a string', function () {
        var result = formatText(req, res, 42);
        assert.strictEqual(typeof result, 'string');
    });
});
