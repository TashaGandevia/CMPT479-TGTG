'use strict';

var assert = require('assert');
var sinon = require('sinon');
var requestExpiry = require('../lib/plugins/requestExpiry.js');
var GatewayTimeoutError = require('restify-errors').GatewayTimeoutError;

describe('requestExpiry', function() {
    var clock;
    var NOW = 1000000;

    beforeEach(function() {
        clock = sinon.useFakeTimers(NOW);
    });

    afterEach(function() {
        clock.restore();
    });

    function makeReq(headers) {
        return { headers: headers || {} };
    }

    describe('option validation', function() {
        it('throws if opts is not an object', function() {
            assert.throws(function() {
                requestExpiry();
            });
            assert.throws(function() {
                requestExpiry('foo');
            });
        });

        it('throws if absoluteHeader is not a string', function() {
            assert.throws(function() {
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws if startHeader missing without absoluteHeader', function() {
            assert.throws(function() {
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws if timeoutHeader missing without absoluteHeader', function() {
            assert.throws(function() {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('accepts only absoluteHeader', function() {
            var fn = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof fn, 'function');
        });

        it('accepts startHeader and timeoutHeader', function() {
            var fn = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            assert.strictEqual(typeof fn, 'function');
        });
    });

    describe('absolute mode', function() {
        var handler;

        beforeEach(function() {
            handler = requestExpiry({ absoluteHeader: 'x-abs' });
        });

        it('calls next() with no args when not expired', function() {
            var req = makeReq({ 'x-abs': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function() {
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
            assert.strictEqual(req.isExpired(), true);
        });

        it('is not expired when expiry equals now', function() {
            var req = makeReq({ 'x-abs': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if header is missing', function() {
            var req = makeReq();
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires if header is not a number', function() {
            var req = makeReq({ 'x-abs': 'garbage' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('relative mode', function() {
        var handler;

        beforeEach(function() {
            handler = requestExpiry({
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
        });

        it('calls next() when start + timeout is in the future', function() {
            var req = makeReq({
                'x-start': String(NOW - 100),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 400);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when start + timeout is in the past', function() {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof GatewayTimeoutError);
            assert.strictEqual(err.context.expiryTime, NOW - 500);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('never expires if start header missing', function() {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if timeout header missing', function() {
            var req = makeReq({ 'x-start': String(NOW - 5000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if headers are invalid', function() {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function() {
        it('does not recompute expiry on second run and re-checks time', function() {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            var next1 = sinon.spy();
            handler(req, {}, next1);
            assert.strictEqual(next1.firstCall.args.length, 0);

            var isExpiredFn = req.isExpired;
            // change header; should be ignored since _expiryTime is cached
            req.headers['x-abs'] = String(NOW - 5000);

            clock.tick(200);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.strictEqual(req.isExpired, isExpiredFn);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.ok(next2.firstCall.args[0] instanceof GatewayTimeoutError);
        });

        it('shares expiry state across different handlers', function() {
            var h1 = requestExpiry({ absoluteHeader: 'x-abs' });
            var h2 = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = makeReq({ 'x-abs': String(NOW + 100) });
            h1(req, {}, sinon.spy());
            var fn = req.isExpired;
            h2(req, {}, sinon.spy());
            assert.strictEqual(req.isExpired, fn);
        });
    });
});
