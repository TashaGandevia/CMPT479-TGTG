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
                requestExpiry({ timeoutHeader: 'x-timeout' });
            });
        });

        it('throws when timeoutHeader is missing in relative mode', function () {
            assert.throws(function () {
                requestExpiry({ startHeader: 'x-start' });
            });
        });

        it('returns a function for valid absolute options', function () {
            var h = requestExpiry({ absoluteHeader: 'x-abs' });
            assert.strictEqual(typeof h, 'function');
        });

        it('returns a function for valid relative options', function () {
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
            handler = requestExpiry({ absoluteHeader: 'x-expiry' });
        });

        it('calls next without error when not expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 1000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            assert.strictEqual(next.firstCall.args.length, 0);
            assert.strictEqual(req._expiryTime, NOW + 1000);
            assert.strictEqual(req.isExpired(), false);
        });

        it('calls next with GatewayTimeoutError when expired', function () {
            var req = makeReq({ 'x-expiry': String(NOW - 1) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.callCount, 1);
            var err = next.firstCall.args[0];
            assert.ok(err instanceof Error);
            assert.strictEqual(err.name, 'GatewayTimeoutError');
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.message, 'Request has expired');
            assert.strictEqual(err.body.context.expiryTime, NOW - 1);
            assert.strictEqual(err.body.context.mode, 'absolute');
            assert.strictEqual(req.isExpired(), true);
        });

        it('is not expired when time equals expiry time', function () {
            var req = makeReq({ 'x-expiry': String(NOW) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires when header is missing', function () {
            var req = makeReq({});
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(1e9);
            assert.strictEqual(req.isExpired(), false);
        });

        it('never expires when header is not numeric', function () {
            var req = makeReq({ 'x-expiry': 'abc' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('isExpired reflects time passing', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 100) });
            handler(req, {}, function () {});
            assert.strictEqual(req.isExpired(), false);
            clock.tick(101);
            assert.strictEqual(req.isExpired(), true);
        });

        it('does not recompute expiry on second invocation', function () {
            var req = makeReq({ 'x-expiry': String(NOW + 100) });
            handler(req, {}, function () {});
            var isExpired = req.isExpired;
            req.headers['x-expiry'] = String(NOW + 99999);
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 100);
            assert.strictEqual(req.isExpired, isExpired);
            assert.strictEqual(next.firstCall.args.length, 0);
            clock.tick(200);
            var next2 = sinon.spy();
            handler(req, {}, next2);
            assert.strictEqual(next2.firstCall.args[0].statusCode, 504);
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
                'x-start': String(NOW - 100),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 400);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('errors with relative mode when expired', function () {
            var req = makeReq({
                'x-start': String(NOW - 1000),
                'x-timeout': '500'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            var err = next.firstCall.args[0];
            assert.strictEqual(err.statusCode, 504);
            assert.strictEqual(err.body.context.mode, 'relative');
            assert.strictEqual(err.body.context.expiryTime, NOW - 500);
        });

        it('never expires if start header is missing', function () {
            var req = makeReq({ 'x-timeout': '500' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if timeout header is missing', function () {
            var req = makeReq({ 'x-start': String(NOW - 5000) });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });

        it('never expires if headers are non-numeric', function () {
            var req = makeReq({ 'x-start': 'a', 'x-timeout': 'b' });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, Infinity);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });

    describe('absolute header precedence', function () {
        it('uses absolute mode and ignores start/timeout headers', function () {
            var handler = requestExpiry({
                absoluteHeader: 'x-abs',
                startHeader: 'x-start',
                timeoutHeader: 'x-timeout'
            });
            var req = makeReq({
                'x-abs': String(NOW + 50),
                'x-start': String(NOW - 10000),
                'x-timeout': '1'
            });
            var next = sinon.spy();
            handler(req, {}, next);
            assert.strictEqual(req._expiryTime, NOW + 50);
            assert.strictEqual(next.firstCall.args.length, 0);
        });
    });
});
