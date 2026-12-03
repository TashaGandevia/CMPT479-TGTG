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

    afterEach(function () {
        sinon.restore();
    });

    it('returns a string body unchanged', function () {
        var result = formatText(req, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('sets Content-Length to the byte length of a string body', function () {
        formatText(req, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('returns an empty string and Content-Length 0 for an empty string', function () {
        var result = formatText(req, res, '');
        assert.strictEqual(result, '');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            0
        ]);
    });

    it('counts bytes rather than characters for multibyte strings', function () {
        var body = 'héllo €';
        var result = formatText(req, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.ok(res.setHeader.firstCall.args[1] > body.length);
    });

    it('converts numbers to strings', function () {
        var result = formatText(req, res, 12345);
        assert.strictEqual(result, '12345');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            5
        ]);
    });

    it('converts objects using their toString method', function () {
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText(req, res, body);
        assert.strictEqual(result, 'custom');
        assert.deepStrictEqual(res.setHeader.firstCall.args, [
            'Content-Length',
            6
        ]);
    });

    it('converts plain objects to [object Object]', function () {
        var result = formatText(req, res, {});
        assert.strictEqual(result, '[object Object]');
    });

    it('converts arrays to comma-joined strings', function () {
        var result = formatText(req, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
    });

    it('converts Buffers to their string content', function () {
        var result = formatText(req, res, Buffer.from('buffered'));
        assert.strictEqual(result, 'buffered');
        assert.strictEqual(res.setHeader.firstCall.args[1], 8);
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

    it('does not use req', function () {
        var result = formatText(undefined, res, 'abc');
        assert.strictEqual(result, 'abc');
    });

    it('propagates errors thrown by res.setHeader', function () {
        res.setHeader = function () {
            throw new Error('header failure');
        };
        assert.throws(function () {
            formatText(req, res, 'abc');
        }, /header failure/);
    });
});
