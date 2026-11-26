var assert = require('assert');
var sinon = require('sinon');
var requestExpiry = require('../lib/plugins/requestExpiry.js');

describe('requestExpiry', function () {
    var clock;
    var NOW = 1700000000000;

    beforeEach(function () {
        clock = sinon.useFakeTimers(NOW);
    });

    afterEach(function () {
        clock.restore();
    });

    function makeReq(headers) {
        return { headers: headers || {} };
    }

    describe('option validation', function () {
        it('throws if opts is not an object', function () {
            assert.throws(function () {
                requestExpiry();
            });
            assert.throws(function () {
                requestExpiry('foo');
            });
        });

        it('throws if absoluteHeader is not a string', function () {
            assert.throws(function () {
                requestExpiry({ absoluteHeader: 123 });
            });
        });

        it('throws if startHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('returns a function with valid absolute opts', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-expiry' });
            assert.strictEqual(typeof fn, 'function');
        });

        it('returns a function with valid relative opts', function () {
            var fn = requestExpiry({ startHeader: 's', timeoutHeader: 't' });
            assert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function () {
        var opts = { absoluteHeader: 'x-expiry' };

        it('calls next without error if not expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 1000) });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('is not expired when time equals expiry', function () {
            var req = makeReq({ 'x-expiry': String(NOW) });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('calls next with GatewayTimeoutError if expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW - 1) });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
        });

        it('never expires if header is missing', function () {
            var req = makeReq({});
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires if header is not numeric', function () {
            var req = makeReq({ 'x-expiry': 'abc' });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('ignores start/timeout headers in absolute mode', function () {
            var fn = requestExpiry({
                absoluteHeader: 'x-expiry',
                startHeader: 's',
                timeoutHeader: 't'
            });
            var req = makeReq({ s: '0', t: '1' });
            var next = sinon.spy();
            fn(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('relative mode', function () {
        var opts = { startHeader: 'x-start', timeoutHeader: 'x-timeout' };

        it('computes expiry as start + timeout and passes', function () {
            var req = makeReq({
                'x-start': String(NOW - 500),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when expired, with relative mode context', function () {
            var req = makeReq({
                'x-start': String(NOW - 2000),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.expiryTime, NOW - 1000);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('never expires if start header missing', function () {
            var req = makeReq({ 'x-timeout': '1000' });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if timeout header missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 10000) });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if headers are non-numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            requestExpiry(opts)(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry but re-evaluates isExpired', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-expiry' });
            var req = makeReq({ 'x-expiry': String(NOW + 1000) });
            var next1 = sinon.spy();
            fn(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            clock.tick(2000);
            var next2 = sinon.spy();
            fn(req, {}, next2);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            var err = next2.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
        });

        it('reuses existing _expiryTime set by a prior handler', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-expiry' });
            var req = makeReq({ 'x-expiry': String(NOW - 5000) });
            var first = sinon.spy();
            fn(req, {}, first);
            // change header; should not affect already computed expiry
            req.headers['x-expiry'] = String(NOW + 100000);
            var second = sinon.spy();
            fn(req, {}, second);
            assert.strictEqual(req._expiryTime, NOW - 5000);
            assert.strictEqual(second.firstCall.args[0].name, 'GatewayTimeoutError');
        });
    });
});
