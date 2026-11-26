'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function build(extra) {
    var opts = { burst: 10, rate: 5 };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return function () {
        return throttle(opts);
    };
}

describe('throttle option validation (xor helper)', function () {
    it('accepts exactly one truthy option: ip', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build({ ip: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts exactly one truthy option: xff', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build({ xff: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts exactly one truthy option: username', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = build({ username: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts one truthy option with others explicitly false', function () {
        assert.doesNotThrow(build({ ip: false, xff: true, username: false }));
        assert.doesNotThrow(build({ ip: true, xff: false, username: false }));
        assert.doesNotThrow(build({ ip: false, xff: false, username: true }));
    });

    it('throws when no option is truthy', function () {
        assert.throws(build({}));
    });

    it('throws when all options are explicitly false', function () {
        assert.throws(build({ ip: false, xff: false, username: false }));
    });

    it('throws when ip and xff are both truthy', function () {
        assert.throws(build({ ip: true, xff: true }));
    });

    it('throws when ip and username are both truthy', function () {
        assert.throws(build({ ip: true, username: true }));
    });

    it('throws when xff and username are both truthy', function () {
        assert.throws(build({ xff: true, username: true }));
    });

    it('throws when all three options are truthy', function () {
        assert.throws(build({ ip: true, xff: true, username: true }));
    });

    it('throws when a second truthy option follows a false one', function () {
        assert.throws(build({ ip: false, xff: true, username: true }));
    });
});
