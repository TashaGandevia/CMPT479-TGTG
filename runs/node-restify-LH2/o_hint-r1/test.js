'use strict';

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
                requestExpiry({ absoluteHeader: 5 });
            });
        });

        it('throws when startHeader is missing in relative mode', function () {
            assert.throws(function () {
                requestExpiry({ timeoutHeader: 't' });
            });
        });

        it('throws when timeoutHeader is missing in relative mode', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 's' });
            });
        });

        it('returns a function in absolute mode', function () {
            var fn = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof fn, 'function');
            assert.strictEqual(fn.length, 3);
        });

        it('returns a function in relative mode', function () {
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

        it('is not expired when time equals the expiry time', function () {
            var req = { headers: { 'x-abs': String(NOW) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('passes GatewayTimeoutError when expired', function () {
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
            assert.strictEqual(err.context.expiryTime, NOW - 1);
            assert.strictEqual(err.context.mode, 'absolute');
            assert.strictEqual(req.isExpired(), true);
        });

        it('never expires when header is missing', function () {
            var req = { headers: {} };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(1e9);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var req = { headers: { 'x-abs': 'abc' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('ignores start/timeout headers in absolute mode', function () {
            var h = requestExpiry({
                absoluteHeader: 'x-abs',
                startHeader: 's',
                timeoutHeader: 't'
            });
            var req = {
                headers: { 'x-abs': String(NOW + 500), s: '1', t: '1' }
            };
            var next = sinon.spy();
            h(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 500);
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
                headers: { 'x-start': String(NOW - 100), 'x-timeout': '500' }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 400);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors when start + timeout is in the past', function () {
            var req = {
                headers: { 'x-start': String(NOW - 1000), 'x-timeout': '500' }
            };
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.context.expiryTime, NOW - 500);
            assert.strictEqual(err.context.mode, 'relative');
        });

        it('never expires when start header is missing', function () {
            var req = { headers: { 'x-timeout': '500' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when timeout header is missing', function () {
            var req = { headers: { 'x-start': '1' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when headers are not numeric', function () {
            var req = { headers: { 'x-start': 'a', 'x-timeout': 'b' } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('repeated invocation', function () {
        it('does not recompute expiry time on second run', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = { headers: { 'x-abs': String(NOW + 100) } };
            var next = sinon.spy();
            handler(req, {}, next);
            var isExpired = req.isExpired;
            req.headers['x-abs'] = String(NOW - 100);
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(req.isExpired, isExpired);
            assert.strictEqual(next.callCount, 2);
            assert.strictEqual(next.secondCall.args.length, 0);
        });

        it('detects expiry on a later handler after time passes', function () {
            var handler = requestExpiry({ absoluteHeader: 'x-abs' });
            var req = { headers: { 'x-abs': String(NOW + 100) } };
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(200);
            handler(req, {}, next);
            var err = next.secondCall.args[0];
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.context.expiryTime, NOW + 100);
        });

        it('reuses an existing _expiryTime and isExpired from another instance', function () {
            var h1 = requestExpiry({ absoluteHeader: 'x-abs' });
            var h2 = requestExpiry({ absoluteHeader: 'other' });
            var req = {
                headers: { 'x-abs': String(NOW + 100), other: '1' }
            };
            var next = sinon.spy();
            h1(req, {}, next);
            h2(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(next.secondCall.args.length, 0);
        });
    });
});
