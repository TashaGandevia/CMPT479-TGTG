'use strict';

const assert = require('assert');
const sinon = require('sinon');

const formatText = require('../lib/formatters/text.js');

describe('formatText', function () {
    let res;

    beforeEach(function () {
        res = {
            setHeader: sinon.spy()
        };
    });

    afterEach(function () {
        sinon.restore();
    });

    it('should return a string body unchanged', function () {
        const result = formatText({}, res, 'hello world');
        assert.strictEqual(result, 'hello world');
    });

    it('should set the Content-Length header to the byte length of the string', function () {
        formatText({}, res, 'hello');
        assert.strictEqual(res.setHeader.callCount, 1);
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 5]);
    });

    it('should use byte length, not character length, for multibyte characters', function () {
        const body = 'héllo €';
        const result = formatText({}, res, body);
        assert.strictEqual(result, body);
        assert.strictEqual(res.setHeader.firstCall.args[0], 'Content-Length');
        assert.strictEqual(res.setHeader.firstCall.args[1], Buffer.byteLength(body));
        assert.notStrictEqual(res.setHeader.firstCall.args[1], body.length);
    });

    it('should handle an empty string', function () {
        const result = formatText({}, res, '');
        assert.strictEqual(result, '');
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 0]);
    });

    it('should convert numbers to strings', function () {
        const result = formatText({}, res, 12345);
        assert.strictEqual(result, '12345');
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 5]);
    });

    it('should convert objects using toString', function () {
        const body = {
            toString: function () {
                return 'custom';
            }
        };
        const result = formatText({}, res, body);
        assert.strictEqual(result, 'custom');
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 6]);
    });

    it('should convert a Buffer body to its string form', function () {
        const result = formatText({}, res, Buffer.from('buffered'));
        assert.strictEqual(result, 'buffered');
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 8]);
    });

    it('should convert arrays using toString', function () {
        const result = formatText({}, res, [1, 2, 3]);
        assert.strictEqual(result, '1,2,3');
        assert.deepStrictEqual(res.setHeader.firstCall.args, ['Content-Length', 5]);
    });

    it('should throw when body is null', function () {
        assert.throws(function () {
            formatText({}, res, null);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should throw when body is undefined', function () {
        assert.throws(function () {
            formatText({}, res, undefined);
        }, TypeError);
        assert.strictEqual(res.setHeader.callCount, 0);
    });

    it('should not depend on the req argument', function () {
        const result = formatText(null, res, 'abc');
        assert.strictEqual(result, 'abc');
    });
});
