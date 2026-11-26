'use strict';

var assert = require('assert');
var sinon = require('sinon');
var GatewayTimeoutError = require('restify-errors').GatewayTimeoutError;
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
                requestExpiry({ absoluteHeader: 123 });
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

        it('should not throw with only absoluteHeader', function () {
            assert.doesNotThrow(function () {
                requestExpiry({ absoluteHeader: 'x-abs' });
            });
        });

        it('should not throw with start and timeout headers', function () {
            assert.doesNotThrow(function () {
                requestExpiry({
                    startHeader: 'x-start',
                    timeoutHeader: 'x-timeout'
                });
            });
        });

        it('should return a function', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof h, 'function');
        });
    });

    describe('absolute mode', function () {
        var handler;

        beforeEach(function () {
            handler = requestExpiry({ absoluteHeader: 'x-expiry' });
        });

        it('should call next() with no error if not expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 5000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 5000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('should call next with GatewayTimeoutError if expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof GatewayTimeoutError);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
            assert.strictEqual(req.isExpired(), true);
        });

        it('should not be expired when exactly at expiry time', function () {
            var req = makeReq({ 'x-expiry': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire if header is missing', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire if header is not a number', function () {
            var req = makeReq({ 'x-expiry': 'abc' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should become expired as time advances', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 100) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(200);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.ok(next2.firstCall.args[0] instanceof GatewayTimeoutError);
        });

        it('should not recompute expiry time on subsequent calls', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 100) });
            handler(req, {}, sinon.spy());
            var isExpiredFn = req.isExpired;
            req.headers['x-expiry'] = String(NOW + 99999);
            handler(req, {}, sinon.spy());
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(req.isExpired, isExpiredFn);
        });

        it('should prefer absoluteHeader over start/timeout headers', function () {
            var h = requestExpiry({
                absoluteHeader: 'x-expiry',
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            var req = makeReq({
                'x-expiry': String(NOW + 10),
                'x-start': String(NOW - 10000),
                'x-timeout': '1'
            });
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 10);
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

        it('should compute expiry as start + timeout and pass', function () {
            var req = makeReq({
                'x-start': String(NOW),
                'x-timeout': '5000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 5000);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should return GatewayTimeoutError when expired', function () {
            var req = makeReq({
                'x-start': String(NOW - 5000),
                'x-timeout': '1000'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof GatewayTimeoutError);
            assert.strictEqual(err.context.expiryTime, NOW - 4000);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('should never expire if start header is missing', function () {
            var req = makeReq({ 'x-timeout': '10' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire if timeout header is missing', function () {
            var req = makeReq({ 'x-start': '1' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('should never expire if headers are not numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(req.isExpired(), false);
        });

        it('should never expire when no headers present', function () {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
