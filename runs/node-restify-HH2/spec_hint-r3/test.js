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

    it('should return the string body unchanged', function () {
        var result = formatText(req, res, 'hello world');

        assert.strictEqual(result, 'hello world');
    });

    it('should set Content-Length to the byte length of the string', function () {
        formatText(req, res, 'hello');

        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should compute Content-Length in bytes, not characters', function () {
        var body = 'h\u00e9llo \u20ac'; // multi-byte characters
        var result = formatText(req, res, body);

        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.ok(res.setHeader.firstCall.args[1] > body.length);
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

    it('should convert an object body using its toString method', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);

        assert.strictEqual(result, 'custom');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 6));
    });

    it('should convert a Buffer body to a string', function () {
        var result = formatText(req, res, Buffer.from('buffered'));

        assert.strictEqual(result, 'buffered');
        assert.ok(res.setHeader.calledWithExactly('Content-Length', 8));
    });

    it('should convert an Error body to its string form', function () {
        var result = formatText(req, res, new Error('boom'));

        assert.strictEqual(result, 'Error: boom');
        assert.ok(
            res.setHeader.calledWithExactly('Content-Length', 'Error: boom'.length)
        );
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

    it('should not use req', function () {
        var result = formatText(null, res, 'abc');

        assert.strictEqual(result, 'abc');
    });

    it('should propagate errors thrown by res.setHeader', function () {
        res.setHeader = sinon.stub().throws(new Error('header fail'));

        assert.throws(function () {
            formatText(req, res, 'abc');
        }, /header fail/);
    });
});
