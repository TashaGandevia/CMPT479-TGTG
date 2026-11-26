'use strict';

var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

describe('throttle xor validation (via throttle options)', function () {
    function make(extra) {
        var opts = { burst: 1, rate: 1 };
        Object.keys(extra).forEach(function (k) {
            opts[k] = extra[k];
        });
        return throttle(opts);
    }

    function assertXorFails(extra) {
        assert.throws(
            function () {
                make(extra);
            },
            function (err) {
                return (
                    err instanceof Error &&
                    /\(ip \^ username \^ xff\)/.test(err.message)
                );
            }
        );
    }

    function assertXorPasses(extra) {
        var handler;
        assert.doesNotThrow(function () {
            handler = make(extra);
        });
        assert.strictEqual(typeof handler, 'function');
    }

    it('returns true (no throw) when only ip is truthy', function () {
        assertXorPasses({ ip: true });
    });

    it('returns true (no throw) when only xff is truthy', function () {
        assertXorPasses({ xff: true });
    });

    it('returns true (no throw) when only username is truthy', function () {
        assertXorPasses({ username: true });
    });

    it('returns false (throws) when none are truthy', function () {
        assertXorFails({});
    });

    it('returns false when all falsy values are supplied', function () {
        assertXorFails({ ip: false, xff: 0, username: '' });
    });

    it('returns false when ip and xff are both truthy', function () {
        assertXorFails({ ip: true, xff: true });
    });

    it('returns false when ip and username are both truthy', function () {
        assertXorFails({ ip: true, username: true });
    });

    it('returns false when xff and username are both truthy', function () {
        assertXorFails({ xff: true, username: true });
    });

    it('returns false when all three are truthy', function () {
        assertXorFails({ ip: true, xff: true, username: true });
    });

    it('treats non-boolean truthy values as true', function () {
        assertXorPasses({ username: 'yes' });
        assertXorPasses({ ip: 1 });
        assertXorFails({ ip: 'a', username: 'b' });
    });

    it('ignores falsy values alongside a single truthy value', function () {
        assertXorPasses({ ip: false, xff: true, username: undefined });
        assertXorPasses({ ip: null, xff: 0, username: true });
        assertXorPasses({ ip: true, xff: '', username: false });
    });
});
