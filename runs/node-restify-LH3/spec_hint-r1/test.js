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
        return throttle(opts);
    }

    function assertThrows(ip, xff, username) {
        assert.throws(function () {
            build(ip, xff, username);
        }, /\(ip \^ username \^ xff\)/);
    }

    function assertOk(ip, xff, username) {
        var handler;
        assert.doesNotThrow(function () {
            handler = build(ip, xff, username);
        });
        assert.strictEqual(typeof handler, 'function');
    }

    describe('exactly one truthy argument -> true (no throw)', function () {
        it('only ip', function () {
            assertOk(true, undefined, undefined);
        });

        it('only xff', function () {
            assertOk(undefined, true, undefined);
        });

        it('only username', function () {
            assertOk(undefined, undefined, true);
        });

        it('only ip, others explicitly false', function () {
            assertOk(true, false, false);
        });

        it('only xff, others explicitly false', function () {
            assertOk(false, true, false);
        });

        it('only username, others explicitly false', function () {
            assertOk(false, false, true);
        });
    });

    describe('no truthy arguments -> false (throws)', function () {
        it('all undefined', function () {
            assertThrows(undefined, undefined, undefined);
        });

        it('all false', function () {
            assertThrows(false, false, false);
        });

        it('mix of false and undefined', function () {
            assertThrows(false, undefined, false);
        });
    });

    describe('two truthy arguments -> false (throws)', function () {
        it('ip and xff', function () {
            assertThrows(true, true, undefined);
        });

        it('ip and username', function () {
            assertThrows(true, false, true);
        });

        it('xff and username', function () {
            assertThrows(false, true, true);
        });
    });

    describe('three truthy arguments -> false (throws)', function () {
        it('all true', function () {
            assertThrows(true, true, true);
        });
    });

    it('throws an Error instance with the expected message', function () {
        var err;
        try {
            build(true, true, true);
        } catch (e) {
            err = e;
        }
        assert.ok(err instanceof Error);
        assert.strictEqual(err.message, '(ip ^ username ^ xff)');
    });
});
