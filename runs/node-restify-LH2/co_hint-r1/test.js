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

    function makeReq(headers) {
        return { headers: headers || {} };
    }

    describe('option validation', function () {
        it('should throw if opts is not an object', function () {
            assert.throws(function () {
                requestExpiry();
            });
            assert.throws(function () {
                requestExpiry('foo');
            });
        });

        it('should throw if absoluteHeader is not a string', function () {
            assert.throws(function () {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('should throw if startHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('should throw if timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('should return a handler function with absoluteHeader only', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof h, 'function');
        });

        it('should return a handler function with start and timeout headers', function () {
            var h = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            assert.strictEqual(typeof h, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('should call next() with no error when not expired', function () {
            var req = makeReq({ 'x-abs': String(NOW + 500) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(req.isExpired(), false);
        });

        it('should call next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-abs': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.body.code, 'GatewayTimeout');
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
            assert.strictEqual(req.isExpired(), true);
        });

        it('should not be expired when time equals expiry time', function () {
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire when header is missing', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire when header is not a number', function () {
            var req = makeReq({ 'x-abs': 'abc' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should reflect time passing through isExpired', function () {
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            handler(req, {}, function () {});
            assert.strictEqual(req.isExpired(), false);
            clock.tick(101);
            assert.strictEqual(req.isExpired(), true);
        });

        it('should error on second run after time passes', function () {
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);
            clock.tick(200);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.ok(next2.firstCall.args[0] instanceof Error);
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

        it('should compute expiry as start + timeout', function () {
            var req = makeReq({
                'x-start': String(NOW - 100),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 400);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should return GatewayTimeoutError with relative mode when expired', function () {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.mode, 'relative');
            assert.strictEqual(err.context.expiryTime, NOW - 500);
        });

        it('should never expire when start header missing', function () {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire when timeout header missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 10000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire when headers are invalid', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated use on same request', function () {
        it('should not recompute expiry time if already set', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            handler(req, {}, function () {});
            var isExpiredFn = req.isExpired;
            req.headers['x-abs'] = String(NOW - 5000);
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should use pre-existing _expiryTime and isExpired', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            req._expiryTime = 5;
            req.isExpired = function () {
                return true;
            };
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.context.expiryTime, 5);
        });
    });
});
