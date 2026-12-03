var nodeAssert = require('assert');
var sinon = require('sinon');
var requestExpiry = require('../lib/plugins/requestExpiry.js');

describe('requestExpiry', function () {
    var clock;

    beforeEach(function () {
        clock = sinon.useFakeTimers(1000000);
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
                requestExpiry('foo');
            });
        });

        it('throws when absoluteHeader is not a string', function () {
            nodeAssert.throws(function () {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws when startHeader is missing in relative mode', function () {
            nodeAssert.throws(function () {
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws when timeoutHeader is missing in relative mode', function () {
            nodeAssert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('does not throw with absoluteHeader only', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-abs' });
            nodeAssert.strictEqual(typeof fn, 'function');
        });

        it('does not throw with start and timeout headers', function () {
            var fn = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            nodeAssert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('calls next() with no args when not expired', function () {
            var req = makeReq({ 'x-abs': String(Date.now() + 500) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.ok(next.calledOnce);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
            nodeAssert.strictEqual(req._expiryTime, Date.now() + 500);
            nodeAssert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var expiry = Date.now() - 1;
            var req = makeReq({ 'x-abs': String(expiry) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.ok(next.calledOnce);
            var err = next.firstCall.args[0];
            nodeAssert.ok(err instanceof Error);
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.message, 'Request has expired');
            nodeAssert.strictEqual(err.body.code, 'GatewayTimeout');
            nodeAssert.strictEqual(err.jse_info.expiryTime, expiry);
            nodeAssert.strictEqual(err.jse_info.mode, 'absolute');
        });

        it('is not expired when time equals expiry exactly', function () {
            var req = makeReq({ 'x-abs': String(Date.now()) });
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
            var req = makeReq({ 'x-abs': 'abc' });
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

        it('computes expiry as start + timeout and passes when valid', function () {
            var start = Date.now();
            var req = makeReq({
                'x-start': String(start),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, start + 1000);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors with relative mode when expired', function () {
            var start = Date.now() - 5000;
            var req = makeReq({
                'x-start': String(start),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.jse_info.mode, 'relative');
            nodeAssert.strictEqual(err.jse_info.expiryTime, start + 1000);
        });

        it('never expires if start header is missing', function () {
            var req = makeReq({ 'x-timeout': '1000' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if timeout header is missing', function () {
            var req = makeReq({ 'x-start': String(Date.now() - 99999) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if headers are non-numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry on the same request but re-checks time', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(Date.now() + 100) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            nodeAssert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            // change the header; should be ignored
            req.headers['x-abs'] = String(Date.now() + 100000);
            clock.tick(200);

            var next2 = sinon.spy();
            handler(req, {}, next2);
            nodeAssert.strictEqual(req.isExpired, isExpiredFn);
            nodeAssert.strictEqual(next2.firstCall.args[0].statusCode, 504);
        });

        it('works across different handler instances on the same request', function () {
            var h1 = requestExpiry({ absoluteHeader: 'x-abs' });
            var h2 = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(Date.now() + 100) });
            var n1 = sinon.spy();
            var n2 = sinon.spy();
            h1(req, {}, n1);
            h2(req, {}, n2);
            nodeAssert.strictEqual(n1.firstCall.args.length, 0);
            nodeAssert.strictEqual(n2.firstCall.args.length, 0);
        });

        it('keeps an existing _expiryTime/isExpired when already set', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': '1' });
            req._expiryTime = Infinity - 0 || 5;
            req.isExpired = function () {
                return false;
            };
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
            nodeAssert.strictEqual(req._expiryTime, 5);
        });
    });
});
