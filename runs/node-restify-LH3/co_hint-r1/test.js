var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

describe('throttle xor (via options validation)', function () {
    function make(extra) {
        var opts = { burst: 1, rate: 1 };
        Object.keys(extra).forEach(function (k) {
            opts[k] = extra[k];
        });
        return throttle(opts);
    }

    function assertThrows(extra) {
        assert.throws(function () {
            make(extra);
        }, /\(ip \^ username \^ xff\)/);
    }

    it('throws when no option is set (xor returns false)', function () {
        assertThrows({});
    });

    it('throws when all options are explicitly false', function () {
        assertThrows({ ip: false, xff: false, username: false });
    });

    it('accepts only ip', function () {
        assert.strictEqual(typeof make({ ip: true }), 'function');
    });

    it('accepts only xff', function () {
        assert.strictEqual(typeof make({ xff: true }), 'function');
    });

    it('accepts only username', function () {
        assert.strictEqual(typeof make({ username: true }), 'function');
    });

    it('accepts one true with others false', function () {
        assert.strictEqual(
            typeof make({ ip: false, xff: true, username: false }),
            'function'
        );
        assert.strictEqual(
            typeof make({ ip: true, xff: false, username: false }),
            'function'
        );
        assert.strictEqual(
            typeof make({ ip: false, xff: false, username: true }),
            'function'
        );
    });

    it('throws when ip and xff are both true', function () {
        assertThrows({ ip: true, xff: true });
    });

    it('throws when ip and username are both true', function () {
        assertThrows({ ip: true, username: true });
    });

    it('throws when xff and username are both true', function () {
        assertThrows({ xff: true, username: true });
    });

    it('throws when all three are true', function () {
        assertThrows({ ip: true, xff: true, username: true });
    });
});
