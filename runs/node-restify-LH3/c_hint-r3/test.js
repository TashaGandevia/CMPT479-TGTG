var assert = require('assert');
var throttle = require('../lib/plugins/throttle.js');

function make(extra) {
    var options = { burst: 1, rate: 1 };
    Object.keys(extra || {}).forEach(function (k) {
        options[k] = extra[k];
    });
    return function () {
        return throttle(options);
    };
}

var MSG = /ip \^ username \^ xff/;

describe('xor (via throttle)', function () {
    it('returns false (throws) when no arguments are truthy (all undefined)', function () {
        assert.throws(make({}), MSG);
    });

    it('throws when all are explicitly false', function () {
        assert.throws(make({ ip: false, xff: false, username: false }), MSG);
    });

    it('does not throw when only ip is true', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = make({ ip: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('does not throw when only xff is true', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = make({ xff: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('does not throw when only username is true', function () {
        var handler;
        assert.doesNotThrow(function () {
            handler = make({ username: true })();
        });
        assert.strictEqual(typeof handler, 'function');
    });

    it('does not throw when one is true and the others are explicitly false', function () {
        assert.doesNotThrow(make({ ip: true, xff: false, username: false }));
        assert.doesNotThrow(make({ ip: false, xff: true, username: false }));
        assert.doesNotThrow(make({ ip: false, xff: false, username: true }));
    });

    it('throws when ip and xff are both true', function () {
        assert.throws(make({ ip: true, xff: true }), MSG);
    });

    it('throws when ip and username are both true', function () {
        assert.throws(make({ ip: true, username: true }), MSG);
    });

    it('throws when xff and username are both true', function () {
        assert.throws(make({ xff: true, username: true }), MSG);
    });

    it('throws when all three are true', function () {
        assert.throws(make({ ip: true, xff: true, username: true }), MSG);
    });

    it('throws an Error instance', function () {
        assert.throws(make({}), function (err) {
            return err instanceof Error;
        });
    });
});
