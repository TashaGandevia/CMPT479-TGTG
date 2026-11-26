'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function make(extra) {
    var opts = { burst: 1, rate: 1 };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return throttle(opts);
}

describe('xor (via throttle)', function () {
    describe('exactly one truthy option', function () {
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

        it('treats explicit false values as falsy alongside one true', function () {
            var handler = make({ ip: false, xff: true, username: false });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts username true with ip and xff undefined', function () {
            var handler = make({ ip: undefined, xff: undefined, username: true });
            assert.strictEqual(typeof handler, 'function');
        });
    });

    describe('no truthy options', function () {
        it('throws when none are given', function () {
            assert.throws(function () {
                make({});
            }, /\(ip \^ username \^ xff\)/);
        });

        it('throws when all are explicitly false', function () {
            assert.throws(function () {
                make({ ip: false, xff: false, username: false });
            }, /\(ip \^ username \^ xff\)/);
        });
    });

    describe('more than one truthy option', function () {
        it('throws for ip and xff', function () {
            assert.throws(function () {
                make({ ip: true, xff: true });
            }, /\(ip \^ username \^ xff\)/);
        });

        it('throws for ip and username', function () {
            assert.throws(function () {
                make({ ip: true, username: true });
            }, /\(ip \^ username \^ xff\)/);
        });

        it('throws for xff and username', function () {
            assert.throws(function () {
                make({ xff: true, username: true });
            }, /\(ip \^ username \^ xff\)/);
        });

        it('throws when all three are true', function () {
            assert.throws(function () {
                make({ ip: true, xff: true, username: true });
            }, /\(ip \^ username \^ xff\)/);
        });

        it('throws when the two true options are separated by a false one', function () {
            assert.throws(function () {
                make({ ip: true, xff: false, username: true });
            }, /\(ip \^ username \^ xff\)/);
        });
    });
});
