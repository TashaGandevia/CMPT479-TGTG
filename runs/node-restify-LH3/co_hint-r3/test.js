var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

describe('xor (via throttle)', function () {
    var MSG = /\(ip \^ username \^ xff\)/;

    function make(opts) {
        var o = { burst: 1, rate: 1 };
        Object.keys(opts).forEach(function (k) {
            o[k] = opts[k];
        });
        return throttle(o);
    }

    describe('exactly one truthy argument (xor returns true)', function () {
        it('accepts only ip', function () {
            var h = make({ ip: true });
            assert.strictEqual(typeof h, 'function');
        });

        it('accepts only xff', function () {
            var h = make({ xff: true });
            assert.strictEqual(typeof h, 'function');
        });

        it('accepts only username', function () {
            var h = make({ username: true });
            assert.strictEqual(typeof h, 'function');
        });

        it('accepts one true with others explicitly false', function () {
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
    });

    describe('no truthy arguments (xor returns false)', function () {
        it('throws when none are specified', function () {
            assert.throws(function () {
                make({});
            }, MSG);
        });

        it('throws when all are explicitly false', function () {
            assert.throws(function () {
                make({ ip: false, xff: false, username: false });
            }, MSG);
        });

        it('throws when some false and others undefined', function () {
            assert.throws(function () {
                make({ ip: false });
            }, MSG);
        });
    });

    describe('more than one truthy argument (xor returns false)', function () {
        it('throws for ip and xff', function () {
            assert.throws(function () {
                make({ ip: true, xff: true });
            }, MSG);
        });

        it('throws for ip and username', function () {
            assert.throws(function () {
                make({ ip: true, username: true });
            }, MSG);
        });

        it('throws for xff and username', function () {
            assert.throws(function () {
                make({ xff: true, username: true });
            }, MSG);
        });

        it('throws when all three are true', function () {
            assert.throws(function () {
                make({ ip: true, xff: true, username: true });
            }, MSG);
        });

        it('throws an Error instance', function () {
            assert.throws(function () {
                make({ ip: true, xff: true });
            }, Error);
        });
    });
});
