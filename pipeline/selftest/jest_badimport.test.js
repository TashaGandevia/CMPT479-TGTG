// Self-test: a missing module, so the file should never load.
const missing = require('../lib/does-not-exist');

test('never runs', () => {});