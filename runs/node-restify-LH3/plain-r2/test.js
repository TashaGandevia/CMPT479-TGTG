var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function build(flags) {
    var opts = { burst: 1, rate: 1 };
    Object.keys(flags).forEach(function (k) {
        opts[k] = flags[k];
    });
    return throttle(opts);
}

function assertRejected(flags) {
    assert.throws(function () {
        build(flags);
    }, /ip \^ username \^ xff/);
}

describe('throttle xor (via throttle options validation)', function () {
    describe('exactly one truthy argument -> true (accepted)', function () {
        it('accepts only ip', function () {
            var handler = build({ ip: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only xff', function () {
            var handler = build({ xff: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts only username', function () {
            var handler = build({ username: true });
            assert.strictEqual(typeof handler, 'function');
        });

        it('accepts one true with the others explicitly false', function () {
            assert.strictEqual(
                typeof build({ ip: false, xff: true, username: false }),
                'function'
            );
            assert.strictEqual(
                typeof build({ ip: false, xff: false, username: true }),
                'function'
            );
            assert.strictEqual(
                typeof build({ ip: true, xff: false, username: false }),
                'function'
            );
        });
    });

    describe('no truthy arguments -> false (rejected)', function () {
        it('rejects when none are given', function () {
            assertRejected({});
        });

        it('rejects when all are explicitly false', function () {
            assertRejected({ ip: false, xff: false, username: false });
        });

        it('rejects when all are undefined', function () {
            assertRejected({
                ip: undefined,
                xff: undefined,
                username: undefined
            });
        });
    });

    describe('more than one truthy argument -> false (rejected)', function () {
        it('rejects ip and xff', function () {
            assertRejected({ ip: true, xff: true });
        });

        it('rejects ip and username', function () {
            assertRejected({ ip: true, username: true });
        });

        it('rejects xff and username', function () {
            assertRejected({ xff: true, username: true });
        });

        it('rejects all three', function () {
            assertRejected({ ip: true, xff: true, username: true });
        });

        it('rejects two true with one false', function () {
            assertRejected({ ip: true, xff: true, username: false });
        });
    });

    it('throws an Error instance with the expected message', function () {
        try {
            build({});
            assert.fail('expected throttle to throw');
        } catch (e) {
            assert.ok(e instanceof Error);
            assert.strictEqual(e.message, '(ip ^ username ^ xff)');
        }
    });
});
