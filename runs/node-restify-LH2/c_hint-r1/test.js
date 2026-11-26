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

        it('throws when startHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws when timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('accepts absoluteHeader only', function () {
            assert.strictEqual(
                typeof requestExpiry({ absoluteHeader: 'x-abs' }),
                'function'
            );
        });

        it('accepts startHeader and timeoutHeader', function () {
            assert.strictEqual(
                typeof requestExpiry({ startHeader: 's', timeoutHeader: 't' }),
                'function'
            );
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('calls next() with no error when not expired', function () {
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.ok(next.calledOnce);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-abs': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.ok(next.calledOnce);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.body.code, 'GatewayTimeout');
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
        });

        it('is not expired when exactly at expiry time', function () {
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var req = makeReq({ 'x-abs': 'garbage' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('relative mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
        });

        it('computes expiry as start + timeout and passes when not expired', function () {
            var req = makeReq({
                'x-start': String(NOW),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('returns GatewayTimeoutError with relative mode when expired', function () {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.mode, 'relative');
            assert.strictEqual(err.context.expiryTime, NOW - 500);
        });

        it('never expires when start header is missing', function () {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header is missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 10000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are not numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry time but re-checks against current time', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            // Change header; should be ignored as _expiryTime is cached
            req.headers['x-abs'] = String(NOW + 999999);
            clock.tick(2000);

            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            var err = next2.firstCall.args[0];
            assert.strictEqual(err.statusCode, 504);
        });

        it('shares state between handlers created from different options', function () {
            var h1 = requestExpiry({ absoluteHeader: 'x-abs' });
            var h2 = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            h1(req, {}, sinon.spy());
            var next = sinon.spy();
            h2(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
