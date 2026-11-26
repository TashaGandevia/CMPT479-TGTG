var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

describe('xor (via throttle)', function () {
    function opts(extra) {
        var o = {
            burst: 1,
            rate: 1
        };
        Object.keys(extra || {}).forEach(function (k) {
            o[k] = extra[k];
        });
        return o;
    }

    function assertThrowsXor(options) {
        assert.throws(function () {
            throttle(options);
        }, /\(ip \^ username \^ xff\)/);
    }

    it('accepts when only ip is truthy', function () {
        var handler = throttle(opts({ ip: true }));
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts when only xff is truthy', function () {
        var handler = throttle(opts({ xff: true }));
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts when only username is truthy', function () {
        var handler = throttle(opts({ username: true }));
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts one truthy with the others explicitly false', function () {
        var handler = throttle(opts({ ip: false, xff: true, username: false }));
        assert.strictEqual(typeof handler, 'function');
    });

    it('throws when no argument is truthy (all undefined)', function () {
        assertThrowsXor(opts());
    });

    it('throws when all arguments are false', function () {
        assertThrowsXor(opts({ ip: false, xff: false, username: false }));
    });

    it('throws when ip and xff are both true', function () {
        assertThrowsXor(opts({ ip: true, xff: true }));
    });

    it('throws when ip and username are both true', function () {
        assertThrowsXor(opts({ ip: true, username: true }));
    });

    it('throws when xff and username are both true', function () {
        assertThrowsXor(opts({ xff: true, username: true }));
    });

    it('throws when all three are true', function () {
        assertThrowsXor(opts({ ip: true, xff: true, username: true }));
    });

    it('throws an Error instance', function () {
        try {
            throttle(opts());
            assert.fail('should have thrown');
        } catch (e) {
            assert.ok(e instanceof Error);
            assert.equal(e.message, '(ip ^ username ^ xff)');
        }
    });
});
