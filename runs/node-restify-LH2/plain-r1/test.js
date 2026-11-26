'use strict';

var assert = require('assert');
var sinon = require('sinon');
var requestExpiry = require('../lib/plugins/requestExpiry.js');
var GatewayTimeoutError = require('restify-errors').GatewayTimeoutError;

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
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('does not throw with only absoluteHeader', function () {
            assert.doesNotThrow(function () {
                requestExpiry({ absoluteHeader: 'x-abs' });
            });
        });

        it('does not throw with start and timeout headers', function () {
            assert.doesNotThrow(function () {
                requestExpiry({
                    startHeader: 'x-start',
                    timeoutHeader: 'x-timeout'
                });
            });
        });

        it('returns a function', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof h, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('calls next without error when not expired', function () {
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-abs': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof GatewayTimeoutError);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
        });

        it('is not expired when expiry equals now', function () {
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header missing', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not a number', function () {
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

        it('computes expiry as start + timeout and passes when valid', function () {
            var req = makeReq({
                'x-start': String(NOW - 500),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when start + timeout is in the past', function () {
            var req = makeReq({
                'x-start': String(NOW - 2000),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof GatewayTimeoutError);
            assert.strictEqual(err.context.expiryTime, NOW - 1000);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('never expires when start header missing', function () {
            var req = makeReq({ 'x-timeout': '1000' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 5000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are non-numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry on the same request', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            var isExpiredFn = req.isExpired;
            req.headers['x-abs'] = String(NOW - 5000);
            handler(req, {}, next);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(next.callCount, 2);
            assert.strictEqual(next.secondCall.args.length, 0);
        });

        it('detects expiry on a later invocation as time advances', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(2000);
            handler(req, {}, next);
            assert.ok(next.secondCall.args[0] instanceof GatewayTimeoutError);
            assert.strictEqual(req.isExpired(), true);
        });
    });
});
