var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

describe('xor (via throttle)', function () {
    function build(ip, xff, username) {
        var opts = { burst: 1, rate: 1 };
        if (ip !== undefined) {
            opts.ip = ip;
        }
        if (xff !== undefined) {
            opts.xff = xff;
        }
        if (username !== undefined) {
            opts.username = username;
        }
        return function () {
            return throttle(opts);
        };
    }

    var MSG = /ip \^ username \^ xff/;

    it('returns true (no throw) when only ip is truthy', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build(true, false, false)();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('returns true (no throw) when only xff is truthy', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build(false, true, false)();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('returns true (no throw) when only username is truthy', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build(false, false, true)();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('treats undefined as falsy when one other is truthy', function () {
        assert.doesNotThrow(build(true, undefined, undefined));
        assert.doesNotThrow(build(undefined, true, undefined));
        assert.doesNotThrow(build(undefined, undefined, true));
    });

    it('returns false (throws) when no argument is truthy', function () {
        assert.throws(build(false, false, false), MSG);
        assert.throws(build(undefined, undefined, undefined), MSG);
    });

    it('returns false (throws) when ip and xff are both truthy', function () {
        assert.throws(build(true, true, false), MSG);
    });

    it('returns false (throws) when ip and username are both truthy', function () {
        assert.throws(build(true, false, true), MSG);
    });

    it('returns false (throws) when xff and username are both truthy', function () {
        assert.throws(build(false, true, true), MSG);
    });

    it('returns false (throws) when all three are truthy', function () {
        assert.throws(build(true, true, true), MSG);
    });
});
