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
        it('throws if opts is not an object', function () {
            nodeAssert.throws(function () {
                requestExpiry();
            });
            nodeAssert.throws(function () {
                requestExpiry('foo');
            });
        });

        it('throws if absoluteHeader is not a string', function () {
            nodeAssert.throws(function () {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws if startHeader missing without absoluteHeader', function () {
            nodeAssert.throws(function () {
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function () {
            nodeAssert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('returns a handler function with absoluteHeader only', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-abs' });
            nodeAssert.strictEqual(typeof fn, 'function');
        });

        it('returns a handler function with start and timeout headers', function () {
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

        it('calls next without error when not expired', function () {
            var req = makeReq({ 'x-abs': String(NOW + 500) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.callCount, 1);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
            nodeAssert.strictEqual(req._expiryTime, NOW + 500);
            nodeAssert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-abs': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            nodeAssert.ok(err instanceof Error);
            nodeAssert.strictEqual(err.name, 'GatewayTimeoutError');
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.message, 'Request has expired');
            nodeAssert.strictEqual(err.body.message, 'Request has expired');
            nodeAssert.strictEqual(err.jse_info.expiryTime, NOW - 1);
            nodeAssert.strictEqual(err.jse_info.mode, 'absolute');
        });

        it('is not expired when time equals expiry time', function () {
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var req = makeReq({});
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

        it('calls next without error when not expired', function () {
            var req = makeReq({
                'x-start': String(NOW - 100),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, NOW + 400);
            nodeAssert.strictEqual(next.callCount, 1);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when expired, with relative mode', function () {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            nodeAssert.strictEqual(err.name, 'GatewayTimeoutError');
            nodeAssert.strictEqual(err.statusCode, 504);
            nodeAssert.strictEqual(err.jse_info.expiryTime, NOW - 500);
            nodeAssert.strictEqual(err.jse_info.mode, 'relative');
        });

        it('never expires when start header missing', function () {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(req._expiryTime, Infinity);
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 5000) });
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
            nodeAssert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry time on second run, but re-checks time', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            nodeAssert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            // change header; should be ignored
            req.headers['x-abs'] = String(NOW - 1000);
            clock.tick(50);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            nodeAssert.strictEqual(next2.firstCall.args.length, 0);
            nodeAssert.strictEqual(req.isExpired, isExpiredFn);
            nodeAssert.strictEqual(req._expiryTime, NOW + 100);

            clock.tick(100);
            var next3 = sinon.spy();
            handler(req, {}, next3);
            nodeAssert.strictEqual(
                next3.firstCall.args[0].name,
                'GatewayTimeoutError'
            );
        });

        it('reuses existing _expiryTime and isExpired from another handler', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            req._expiryTime = NOW - 1;
            req.isExpired = function () {
                return true;
            };
            var next = sinon.spy();
            handler(req, {}, next);
            nodeAssert.strictEqual(
                next.firstCall.args[0].name,
                'GatewayTimeoutError'
            );
            nodeAssert.strictEqual(
                next.firstCall.args[0].jse_info.expiryTime,
                NOW - 1
            );
        });
    });
});
