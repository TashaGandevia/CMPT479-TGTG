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

    it('should return a string body unchanged', function () {
        var res = makeRes();
        var result = formatText({}, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('should set Content-Length to the byte length of the string', function () {
        var res = makeRes();
        formatText({}, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should use byte length rather than character length for multibyte characters', function () {
        var res = makeRes();
        var body = 'héllo €';
        var result = formatText({}, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(
            res.setHeader.firstCall.args[1],
            Buffer.byteLength(body)
        );
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('should handle an empty string', function () {
        var res = makeRes();
        var result = formatText({}, res, '');
        assert.strictEqual(result, '');
        assert.strictEqual(res.setHeader.firstCall.args[1], 0);
    });

    it('should convert a number body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, 12345);
        assert.strictEqual(result, '12345');
        assert.strictEqual(res.setHeader.firstCall.args[1], 5);
    });

    it('should convert a Buffer body to a string', function () {
        var res = makeRes();
        var result = formatText({}, res, Buffer.from('buffer data'));
        assert.strictEqual(result, 'buffer data');
        assert.strictEqual(res.setHeader.firstCall.args[1], 11);
    });

    it('should convert an object body using toString', function () {
        var res = makeRes();
        var result = formatText({}, res, { a: 1 });
        assert.strictEqual(result, '[object Object]');
        assert.strictEqual(res.setHeader.firstCall.args[1], 15);
    });

    it('should use a custom toString implementation', function () {
        var res = makeRes();
        var body = {
            toString: function () {
                return 'custom';
            }
        };
        var result = formatText({}, res, body);
        assert.strictEqual(result, 'custom');
        assert.strictEqual(res.setHeader.firstCall.args[1], 6);
    });

    it('should throw when body is null', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });

    it('should throw when body is undefined', function () {
        var res = makeRes();
        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.called, false);
    });
});
