'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function makeOptions(extra) {
    var opts = {
        burst: 1,
        rate: 1
    };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return opts;
}

describe('throttle xor option validation (xor)', function () {
    describe('exactly one truthy option (xor === true)', function () {
        it('accepts only ip', function () {
            var handler = throttle(makeOptions({ ip: true }));
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only xff', function () {
            var handler = throttle(makeOptions({ xff: true }));
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only username', function () {
            var handler = throttle(makeOptions({ username: true }));
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts one true with others explicitly false', function () {
            assert.doesNotThrow(function () {
                throttle(makeOptions({ ip: false, xff: true, username: false }));
            });
            assert.doesNotThrow(function () {
                throttle(makeOptions({ ip: false, xff: false, username: true }));
            });
            assert.doesNotThrow(function () {
                throttle(makeOptions({ ip: true, xff: false, username: false }));
            });
        });
    });

    describe('no truthy options (xor === false)', function () {
        it('throws when none are given', function () {
            assert.throws(function () {
                throttle(makeOptions());
            }, Error);
        });

        it('throws when all are explicitly false', function () {
            assert.throws(function () {
                throttle(makeOptions({ ip: false, xff: false, username: false }));
            }, Error);
        });
    });

    describe('multiple truthy options (xor === false)', function () {
        it('throws for ip and xff', function () {
            assert.throws(function () {
                throttle(makeOptions({ ip: true, xff: true }));
            }, Error);
        });

        it('throws for ip and username', function () {
            assert.throws(function () {
                throttle(makeOptions({ ip: true, username: true }));
            }, Error);
        });

        it('throws for xff and username', function () {
            assert.throws(function () {
                throttle(makeOptions({ xff: true, username: true }));
            }, Error);
        });

        it('throws for all three', function () {
            assert.throws(function () {
                throttle(makeOptions({ ip: true, xff: true, username: true }));
            }, Error);
        });

        it('throws with the xor error message', function () {
            assert.throws(function () {
                throttle(makeOptions({ ip: true, xff: true, username: true }));
            }, /ip \^ username \^ xff/);
        });
    });
});
