var nodeAssert = require('assert');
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

    function makeReq(headers) {
        return { headers: headers || {} };
    }

    describe('option validation', function () {
        it('throws when opts is not an object', function () {
            nodeAssert.throws(function () {
                requestExpiry();
            });
            nodeAssert.throws(function () {
                requestExpiry('str');
            });
        });

        it('throws when absoluteHeader is not a string', function () {
            nodeAssert.throws(function () {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws when startHeader missing without absoluteHeader', function () {
            nodeAssert.throws(function () {
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws when timeoutHeader missing without absoluteHeader', function () {
            nodeAssert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('returns a function for valid relative opts', function () {
            var fn = requestExpiry({ startHeader: 's', timeoutHeader: 't' });
            nodeAssert.strictEqual(typeof fn, 'function');
        });

        it('returns a function for valid absolute opts', function () {
            var fn = requestExpiry({ absoluteHeader: 'a' });
            nodeAssert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-expiry' });
        });

        it('calls next() with no args when not expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 500) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.ok(next.calledOnce);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
            nodeAssert.strictEqual(req._expiryTime, NOW + 500);
            nodeAssert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.ok(next.calledOnce);
            var err = next.firstCall.args[0];
            nodeAssert.ok(err instanceof Error);
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.message, 'Request has expired');
            nodeAssert.strictEqual(err.body.context.mode, 'absolute');
            nodeAssert.strictEqual(err.body.context.expiryTime, NOW - 1);
        });

        it('is not expired when time equals expiry', function () {
            var req = makeReq({ 'x-expiry': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
            nodeAssert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var req = makeReq({ 'x-expiry': 'abc' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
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
                'x-start': String(NOW - 100),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, NOW + 400);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when expired with mode relative', function () {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.body.context.mode, 'relative');
            nodeAssert.strictEqual(err.body.context.expiryTime, NOW - 500);
        });

        it('never expires when start header missing', function () {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are non-numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry on second run but re-checks time', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-expiry' });
            var req = makeReq({ 'x-expiry': String(NOW + 100) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            nodeAssert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            req.headers['x-expiry'] = String(NOW + 99999);
            clock.tick(200);

            var next2 = sinon.spy();
            handler(req, {}, next2);
            nodeAssert.strictEqual(req.isExpired, isExpiredFn);
            nodeAssert.strictEqual(req._expiryTime, NOW + 100);
            nodeAssert.strictEqual(next2.firstCall.args[0].statusCode, 504);
        });

        it('uses a pre-existing isExpired when _expiryTime already set', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-expiry' });
            var req = makeReq();
            req._expiryTime = 5;
            req.isExpired = function () {
                return false;
            };
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
