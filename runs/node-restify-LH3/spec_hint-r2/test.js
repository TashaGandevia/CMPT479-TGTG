'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function make(extra) {
    var opts = { burst: 10, rate: 5 };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return throttle(opts);
}

var XOR_ERR = /\(ip \^ username \^ xff\)/;

describe('xor (via throttle)', function () {
    describe('no truthy arguments -> false', function () {
        it('throws when ip, xff and username are all omitted', function () {
            assert.throws(function () {
                make({});
            }, XOR_ERR);
        });

        it('throws when ip, xff and username are all false', function () {
            assert.throws(function () {
                make({ ip: false, xff: false, username: false });
            }, XOR_ERR);
        });

        it('throws when values are null/undefined', function () {
            assert.throws(function () {
                make({ ip: null, xff: undefined, username: null });
            }, XOR_ERR);
        });
    });

    describe('exactly one truthy argument -> true', function () {
        it('accepts only ip', function () {
            var handler = make({ ip: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only xff', function () {
            var handler = make({ xff: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only username', function () {
            var handler = make({ username: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts one true with the others explicitly false', function () {
            assert.strictEqual(
                typeof make({ ip: false, xff: true, username: false }),
                'function'
            );
            assert.strictEqual(
                typeof make({ ip: false, xff: false, username: true }),
                'function'
            );
            assert.strictEqual(
                typeof make({ ip: true, xff: false, username: false }),
                'function'
            );
        });
    });

    describe('more than one truthy argument -> false', function () {
        it('throws for ip and xff', function () {
            assert.throws(function () {
                make({ ip: true, xff: true });
            }, XOR_ERR);
        });

        it('throws for ip and username', function () {
            assert.throws(function () {
                make({ ip: true, username: true });
            }, XOR_ERR);
        });

        it('throws for xff and username', function () {
            assert.throws(function () {
                make({ xff: true, username: true });
            }, XOR_ERR);
        });

        it('throws for ip and username with xff false (gap between)', function () {
            assert.throws(function () {
                make({ ip: true, xff: false, username: true });
            }, XOR_ERR);
        });

        it('throws when all three are true', function () {
            assert.throws(function () {
                make({ ip: true, xff: true, username: true });
            }, XOR_ERR);
        });
    });
});
