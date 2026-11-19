// Self-test: a missing module, so the file should never load.
const missing = require('../lib/does-not-exist');

describe('selftest', function () {
    it('never runs', function () {});
});