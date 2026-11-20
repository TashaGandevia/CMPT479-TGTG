'use strict';
var assert = require('assert');
var hrTimeDurationInMs = require('../lib/plugins/utils/hrTimeDurationInMs');

describe('hrTimeDurationInMs', function () {
    it('returns null when inputs are not arrays', function () {
        assert.strictEqual(hrTimeDurationInMs(null, [0, 0]), null);
        assert.strictEqual(hrTimeDurationInMs([0, 0], 'x'), null);
    });
    it('converts seconds and nanoseconds to milliseconds', function () {
        assert.strictEqual(hrTimeDurationInMs([1, 0], [2, 500000000]), 1500);
    });
    it('rounds to the nearest millisecond', function () {
        assert.strictEqual(hrTimeDurationInMs([0, 0], [0, 1600000]), 2);
    });
});