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

    it('should set Content-Length header to the byte length of a string', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should use byte length rather than character length for multibyte strings', function () {
        var body = 'héllo ☃';
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(res.setHeader.firstCall.args[1], Buffer.byteLength(body));
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('should handle an empty string', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 0);
    });

    it('should convert numbers to strings', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should convert objects using toString()', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 6);
    });

    it('should convert a Buffer to a string', function () {
        var result = formatText(req, res, Buffer.from('buffer body'));
        assert.strictEqual(result, 'buffer body');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('should convert an Error to its string form', function () {
        var err = new Error('boom');
        var result = formatText(req, res, err);
        assert.strictEqual(result, err.toString());
        assert.strictEqual(res.setHeader.firstCall.args[1],
            Buffer.byteLength(err.toString()));
    });

    it('should convert arrays using toString()', function () {
        var result = formatText(req, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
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

    it('should not use the req object', function () {
        var result = formatText(null, res, 'abc');
        assert.strictEqual(result, 'abc');
    });
});
