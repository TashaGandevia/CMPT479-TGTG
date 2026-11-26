'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function make(opts) {
    var base = { burst: 10, rate: 0.5 };
    Object.keys(opts).forEach(function (k) {
        base[k] = opts[k];
    });
    return function () {
        return throttle(base);
    };
}

describe('throttle xor validation (xor via throttle)', function () {
    it('accepts only ip set', function () {
        var handler = make({ ip: true })();
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts only xff set', function () {
        var handler = make({ xff: true })();
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts only username set', function () {
        var handler = make({ username: true })();
        assert.strictEqual(typeof handler, 'function');
    });

    it('accepts exactly one true with others explicitly false', function () {
        assert.strictEqual(
            typeof make({ ip: false, xff: true, username: false })(),
            'function'
        );
        assert.strictEqual(
            typeof make({ ip: true, xff: false, username: false })(),
            'function'
        );
        assert.strictEqual(
            typeof make({ ip: false, xff: false, username: true })(),
            'function'
        );
    });

    it('throws when no option is set', function () {
        assert.throws(make({}), Error);
    });

    it('throws when all options are false', function () {
        assert.throws(make({ ip: false, xff: false, username: false }), Error);
    });

    it('throws when ip and xff are both set', function () {
        assert.throws(make({ ip: true, xff: true }), Error);
    });

    it('throws when ip and username are both set', function () {
        assert.throws(make({ ip: true, username: true }), Error);
    });

    it('throws when xff and username are both set', function () {
        assert.throws(make({ xff: true, username: true }), Error);
    });

    it('throws when all three options are set', function () {
        assert.throws(
            make({ ip: true, xff: true, username: true }),
            Error
        );
    });

    it('throws with a message describing the exclusive-or constraint', function () {
        assert.throws(make({ ip: true, xff: true }), function (err) {
            return err instanceof Error && /ip/.test(err.message) &&
                /username/.test(err.message) && /xff/.test(err.message);
        });
    });
});
