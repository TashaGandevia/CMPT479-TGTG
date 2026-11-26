var assert = require('assert');
var sinon = require('sinon');
var requestExpiry = require('../lib/plugins/requestExpiry.js');

describe('requestExpiry', function () {
    var clock;
    var NOW = 1000000;

    beforeEach(function () {
        clock = sinon.useFakeTimers(NOW);
    });

    afterEach(function () {
        clock.restore();
    });

    describe('option validation', function () {
        it('throws when opts is not an object', function () {
            assert.throws(function () {
                requestExpiry();
            });
            assert.throws(function () {
                requestExpiry('foo');
            });
        });

        it('throws when absoluteHeader is not a string', function () {
            assert.throws(function () {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws when startHeader is missing in relative mode', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws when timeoutHeader is missing in relative mode', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('does not throw with only absoluteHeader', function () {
            assert.doesNotThrow(function () {
                requestExpiry({ absoluteHeader: 'abs' });
            });
        });

        it('does not throw with start and timeout headers', function () {
            var fn = requestExpiry({ startHeader: 's', timeoutHeader: 't' });
            assert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function () {
        it('calls next() with no args when not expired', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: String(NOW + 100) } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: String(NOW - 1) } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
        });

        it('is not expired when now equals expiry time', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: String(NOW) } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: {} };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is not a number', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: 'garbage' } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('relative mode', function () {
        var opts = { startHeader: 'start', timeoutHeader: 'timeout' };

        it('computes expiry as start + timeout and passes when valid', function () {
            var h = requestExpiry(opts);
            var req = {
                headers: { start: String(NOW - 50), timeout: '100' }
            };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 50);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors with relative mode when expired', function () {
            var h = requestExpiry(opts);
            var req = {
                headers: { start: String(NOW - 200), timeout: '100' }
            };
            var next = sinon.spy();
            h(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.context.mode, 'relative');
            assert.strictEqual(err.context.expiryTime, NOW - 100);
        });

        it('never expires when start header is missing', function () {
            var h = requestExpiry(opts);
            var req = { headers: { timeout: '100' } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header is missing', function () {
            var h = requestExpiry(opts);
            var req = { headers: { start: '1' } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are non-numeric', function () {
            var h = requestExpiry(opts);
            var req = { headers: { start: 'a', timeout: 'b' } };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry time on second run', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: String(NOW + 100) } };
            h(req, {}, sinon.spy());
            var isExpired = req.isExpired;
            req.headers.abs = String(NOW - 500);
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req.isExpired, isExpired);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('detects expiry as time advances', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = { headers: { abs: String(NOW + 100) } };
            var next1 = sinon.spy();
            h(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);
            clock.tick(101);
            var next2 = sinon.spy();
            h(req, {}, next2);
            assert.strictEqual(
                next2.firstCall.args[0].name,
                'GatewayTimeoutError'
            );
            assert.strictEqual(req.isExpired(), true);
        });

        it('uses an existing isExpired if _expiryTime is already set', function () {
            var h = requestExpiry({ absoluteHeader: 'abs' });
            var req = {
                headers: {},
                _expiryTime: 5,
                isExpired: function () {
                    return false;
                }
            };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
