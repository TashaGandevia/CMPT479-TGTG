// Self-test for run_tests.py: one test per outcome, to check the categories.
const assert = require('assert');

describe('selftest', function () {
    it('passes', function () { assert.strictEqual(1, 1); });
    it('fails an assertion', function () { assert.strictEqual(1, 2); });
    it('throws a runtime error', function () { const x = null; x.foo(); });
    it('times out', function (done) { /* never calls done */ });
});