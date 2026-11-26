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
                requestExpiry({ absoluteHeader: 123 });
            });
        });

        it('throws when startHeader is missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws when timeoutHeader is missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('returns a function with absoluteHeader only', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof h, 'function');
        });

        it('returns a function with start and timeout headers', function () {
            var h = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            assert.strictEqual(typeof h, 'function');
        });
    });

    describe('absolute mode', function () {
        var opts = { absoluteHeader: 'x-abs' };

        it('calls next() without error when not expired', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-abs': String(NOW - 1) });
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

        it('is not expired when expiry equals now', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var h = requestExpiry(opts);
            var req = makeReq();
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-abs': 'abc' });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('relative mode', function () {
        var opts = { startHeader: 'x-start', timeoutHeader: 'x-timeout' };

        it('computes expiry as start + timeout and passes when not expired', function () {
            var h = requestExpiry(opts);
            var req = makeReq({
                'x-start': String(NOW - 500),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when expired', function () {
            var h = requestExpiry(opts);
            var req = makeReq({
                'x-start': String(NOW - 2000),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            h(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.context.expiryTime, NOW - 1000);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('never expires when start header is missing', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-timeout': '1000' });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header is missing', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-start': String(NOW - 5000) });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are invalid', function () {
            var h = requestExpiry(opts);
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry time when run again on same request', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            h(req, {}, next);
            var isExpiredFn = req.isExpired;
            req.headers['x-abs'] = String(NOW - 1000);
            h(req, {}, next);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(next.callCount, 2);
            assert.strictEqual(next.secondCall.args.length, 0);
        });

        it('detects expiry as time advances', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(1001);
            h(req, {}, next);
            var err = next.secondCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
        });

        it('uses an existing isExpired from a previous handler', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq();
            req._expiryTime = NOW - 10;
            req.isExpired = function () {
                return true;
            };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(next.firstCall.args[0].name, 'GatewayTimeoutError');
            assert.strictEqual(next.firstCall.args[0].context.expiryTime, NOW - 10);
        });
    });
});
