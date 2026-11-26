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
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('throws if startHeader is not a string', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 1, timeoutHeader: 't' });
            });
        });

        it('accepts absoluteHeader alone', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof fn, 'function');
        });

        it('accepts startHeader and timeoutHeader', function () {
            var fn = requestExpiry({ startHeader: 's', timeoutHeader: 't' });
            assert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('calls next without error when not expired', function () {
            var req = { headers: { 'x-abs': String(NOW + 1000) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = { headers: { 'x-abs': String(NOW - 1) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.body.message, 'Request has expired');
            assert.deepStrictEqual(err.context, {
                expiryTime: NOW - 1,
                mode: 'absolute'
            });
        });

        it('is not expired when time equals expiry time', function () {
            var req = { headers: { 'x-abs': String(NOW) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var req = { headers: {} };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var req = { headers: { 'x-abs': 'abc' } };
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

        it('computes expiry as start + timeout and passes when valid', function () {
            var req = {
                headers: { 'x-start': String(NOW), 'x-timeout': '500' }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('returns error with relative mode when expired', function () {
            var req = {
                headers: { 'x-start': String(NOW - 1000), 'x-timeout': '500' }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.deepStrictEqual(err.context, {
                expiryTime: NOW - 500,
                mode: 'relative'
            });
        });

        it('never expires when start header missing', function () {
            var req = { headers: { 'x-timeout': '500' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header missing', function () {
            var req = { headers: { 'x-start': String(NOW - 100000) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are non-numeric', function () {
            var req = { headers: { 'x-start': 'a', 'x-timeout': 'b' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry on second run but re-checks time', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = { headers: { 'x-abs': String(NOW + 1000) } };
            var next1 = sinon.spy();
            handler(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);
            var isExpiredFn = req.isExpired;

            // change header; should be ignored
            req.headers['x-abs'] = String(NOW + 999999);
            clock.tick(2000);

            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(next2.firstCall.args[0].name, 'GatewayTimeoutError');
        });

        it('isExpired reflects time passing', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = { headers: { 'x-abs': String(NOW + 100) } };
            handler(req, {}, function () {});
            assert.strictEqual(req.isExpired(), false);
            clock.tick(101);
            assert.strictEqual(req.isExpired(), true);
        });

        it('uses existing _expiryTime and isExpired when already set', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = {
                headers: {},
                _expiryTime: 123,
                isExpired: function () {
                    return false;
                }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, 123);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
