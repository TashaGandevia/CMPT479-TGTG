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

    it('sets Content-Length to the byte length of a string body', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('uses byte length rather than character length for multibyte characters', function () {
        var body = 'h\u00e9llo \u20ac';
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('handles an empty string body', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 0);
    });

    it('converts a number body to a string', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('converts a Buffer body to a string', function () {
        var result = formatText(req, res, Buffer.from('buffer data'));
        assert.strictEqual(result, 'buffer data');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('uses the toString() of an object body', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 6);
    });

    it('converts an array body using its toString', function () {
        var result = formatText(req, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('throws a TypeError when body is null', function () {
        assert.throws(function () {
            formatText(req, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('throws a TypeError when body is undefined', function () {
        assert.throws(function () {
            formatText(req, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('does not touch the request object', function () {
        var reqSpy = sinon.spy();
        var request = { anything: reqSpy };
        formatText(request, res, 'x');
        assert.strictEqual(reqSpy.called, false);
    });

    it('propagates errors thrown by res.setHeader', function () {
        res.setHeader = sinon.stub().throws(new Error('header failure'));
        assert.throws(function () {
            formatText(req, res, 'abc');
        }, /header failure/);
    });
});
