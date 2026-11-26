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
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws if startHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 'timeout' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 'start' });
            });
        });

        it('returns a handler function with absoluteHeader only', function () {
            var h = requestExpiry({ absoluteHeader: 'x-expiry' });
            assert.strictEqual(typeof h, 'function');
        });

        it('returns a handler function with start and timeout headers', function () {
            var h = requestExpiry({
                startHeader: 'start',
                timeoutHeader: 'timeout'
            });
            assert.strictEqual(typeof h, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-expiry' });
        });

        it('calls next() with no error when not expired', function () {
            var req = { headers: { 'x-expiry': String(NOW + 1000) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next() with no error when exactly at expiry time', function () {
            var req = { headers: { 'x-expiry': String(NOW) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = { headers: { 'x-expiry': String(NOW - 1) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.body.message, 'Request has expired');
            assert.strictEqual(err.jse_info.expiryTime, NOW - 1);
            assert.strictEqual(err.jse_info.mode, 'absolute');
            assert.strictEqual(req.isExpired(), true);
        });

        it('never expires if header is missing', function () {
            var req = { headers: {} };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(1e9);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires if header is not numeric', function () {
            var req = { headers: { 'x-expiry': 'abc' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('ignores start/timeout headers', function () {
            var req = {
                headers: {
                    'x-expiry': String(NOW + 500),
                    start: '0',
                    timeout: '1'
                }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('re-evaluates expiry as time passes on subsequent calls', function () {
            var req = { headers: { 'x-expiry': String(NOW + 100) } };
            var next1 = sinon.spy();
            handler(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);

            clock.tick(200);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.strictEqual(next2.firstCall.args.length, 1);
            assert.strictEqual(
                next2.firstCall.args[0].name,
                'GatewayTimeoutError'
            );
        });

        it('only initializes once per request', function () {
            var req = { headers: { 'x-expiry': String(NOW + 100) } };
            handler(req, {}, function () {});
            var isExpired = req.isExpired;
            req.headers['x-expiry'] = String(NOW + 999999);
            handler(req, {}, function () {});
            assert.strictEqual(req.isExpired, isExpired);
            assert.strictEqual(req._expiryTime, NOW + 100);
        });

        it('returns the result of next()', function () {
            var req = { headers: {} };
            var result = handler(req, {}, function () {
                return 'ret';
            });
            assert.strictEqual(result, 'ret');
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
            var req = {
                headers: { 'x-start': String(NOW), 'x-timeout': '5000' }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 5000);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when start + timeout is in the past', function () {
            var req = {
                headers: {
                    'x-start': String(NOW - 5000),
                    'x-timeout': '1000'
                }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.jse_info.expiryTime, NOW - 4000);
            assert.strictEqual(err.jse_info.mode, 'relative');
        });

        it('never expires if start header missing', function () {
            var req = { headers: { 'x-timeout': '10' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if timeout header missing', function () {
            var req = { headers: { 'x-start': String(NOW - 100000) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if headers are non-numeric', function () {
            var req = { headers: { 'x-start': 'a', 'x-timeout': 'b' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('becomes expired after time passes', function () {
            var req = {
                headers: { 'x-start': String(NOW), 'x-timeout': '100' }
            };
            handler(req, {}, function () {});
            assert.strictEqual(req.isExpired(), false);
            clock.tick(100);
            assert.strictEqual(req.isExpired(), false);
            clock.tick(1);
            assert.strictEqual(req.isExpired(), true);
        });
    });
});
