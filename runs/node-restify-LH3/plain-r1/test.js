var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

var XOR_MESSAGE = '(ip ^ username ^ xff)';

function build(extra) {
    var opts = { burst: 1, rate: 1 };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return throttle(opts);
}

function assertXorFails(extra) {
    assert.throws(function () {
        build(extra);
    }, function (err) {
        return err instanceof Error && err.message === XOR_MESSAGE;
    });
}

function assertXorPasses(extra) {
    var handler;
    assert.doesNotThrow(function () {
        handler = build(extra);
    });
    assert.strictEqual(typeof handler, 'function');
}

describe('throttle xor (via throttle options)', function () {
    it('returns false when no arguments are truthy (none set)', function () {
        assertXorFails({});
    });

    it('returns false when all options are explicitly false', function () {
        assertXorFails({ ip: false, xff: false, username: false });
    });

    it('returns true when only ip is set', function () {
        assertXorPasses({ ip: true });
    });

    it('returns true when only xff is set', function () {
        assertXorPasses({ xff: true });
    });

    it('returns true when only username is set', function () {
        assertXorPasses({ username: true });
    });

    it('returns true when one is true and others explicitly false', function () {
        assertXorPasses({ ip: true, xff: false, username: false });
        assertXorPasses({ ip: false, xff: true, username: false });
        assertXorPasses({ ip: false, xff: false, username: true });
    });

    it('returns false when ip and xff are both set', function () {
        assertXorFails({ ip: true, xff: true });
    });

    it('returns false when ip and username are both set', function () {
        assertXorFails({ ip: true, username: true });
    });

    it('returns false when xff and username are both set', function () {
        assertXorFails({ xff: true, username: true });
    });

    it('returns false when all three are set', function () {
        assertXorFails({ ip: true, xff: true, username: true });
    });
});
