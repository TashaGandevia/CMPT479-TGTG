'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function make(extra) {
    var opts = { burst: 1, rate: 1 };
    Object.keys(extra || {}).forEach(function (k) {
        opts[k] = extra[k];
    });
    return function () {
        return throttle(opts);
    };
}

var MSG = /ip \^ username \^ xff/;

describe('xor (via throttle)', function () {
    describe('returns true when exactly one argument is truthy', function () {
        it('ip only', function () {
            var handler = make({ ip: true })();
            assert.strictEqual(typeof handler, 'function');
        });

        it('xff only', function () {
            var handler = make({ xff: true })();
            assert.strictEqual(typeof handler, 'function');
        });

        it('username only', function () {
            var handler = make({ username: true })();
            assert.strictEqual(typeof handler, 'function');
        });

        it('one true and others explicitly false', function () {
            var handler = make({ ip: false, xff: true, username: false })();
            assert.strictEqual(typeof handler, 'function');
        });

        it('one true in the last position, others false', function () {
            var handler = make({ ip: false, xff: false, username: true })();
            assert.strictEqual(typeof handler, 'function');
        });
    });

    describe('returns false when no argument is truthy', function () {
        it('all undefined', function () {
            assert.throws(make({}), MSG);
        });

        it('all explicitly false', function () {
            assert.throws(
                make({ ip: false, xff: false, username: false }),
                MSG
            );
        });
    });

    describe('returns false when more than one argument is truthy', function () {
        it('ip and xff', function () {
            assert.throws(make({ ip: true, xff: true }), MSG);
        });

        it('ip and username', function () {
            assert.throws(make({ ip: true, username: true }), MSG);
        });

        it('xff and username', function () {
            assert.throws(make({ xff: true, username: true }), MSG);
        });

        it('all three', function () {
            assert.throws(
                make({ ip: true, xff: true, username: true }),
                MSG
            );
        });

        it('two true with one false', function () {
            assert.throws(
                make({ ip: true, xff: false, username: true }),
                MSG
            );
        });
    });
});
