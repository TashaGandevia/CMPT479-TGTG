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
            setHeader: sinon.stub()
        };
    });

    it('should return a string body unchanged', function () {
        var result = formatText(req, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('should set Content-Length to the byte length of a string body', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('should return an empty string and set Content-Length 0 for an empty string', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 0));
    });

    it('should compute Content-Length in bytes, not characters, for multibyte strings', function () {
        var body = 'héllo €';
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.ok(
            res.setHeader.calledWithExactly('Content-Length', Buffer.byteLength(body))
        );
        assert.notStrictEqual(Buffer.byteLength(body), body.length);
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

    it('should use the object toString for plain objects', function () {
        var result = formatText(req, res, {});
        assert.strictEqual(result, '[object Object]');
        assert.ok(
            res.setHeader.calledWithExactly('Content-Length', '[object Object]'.length)
        );
    });

    it('should use a custom toString implementation if present', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('should convert an array body using Array toString', function () {
        var result = formatText(req, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 5));
    });

    it('should throw when body is null', function () {
        assert.throws(function () {
            formatText(req, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should throw when body is undefined', function () {
        assert.throws(function () {
            formatText(req, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should not use the req argument', function () {
        var result = formatText(null, res, 'abc');
        assert.strictEqual(result, 'abc');
    });
});
