// Runs one test file with the repo's own Mocha (through its API, since
// Mocha 8's CLI breaks on Node 26) and writes the results as JSON.
// Usage, from the repo root: node mocha_json.cjs <test file> <out.json> [preload ...]
'use strict';
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');

const [testFile, outFile, ...preloads] = process.argv.slice(2);

// Load mocha and the preloads from the repo's node_modules, not from TGTG/pipeline
const repoRequire = createRequire(path.join(process.cwd(), 'package.json'));

const result = { runner: 'mocha', loadError: null, tests: [] };

function finish() {
    fs.writeFileSync(outFile, JSON.stringify(result, null, 2));
    // Same as mocha --exit: don't hang on servers or timers the test left open
    process.exit(0);
}

try {
    preloads.forEach((p) => repoRequire(p)); // e.g. @parcel/babel-register
    const Mocha = repoRequire('mocha');
    const mocha = new Mocha({ reporter: function () {} }); // silent, we collect events below
    mocha.addFile(path.resolve(testFile));

    const runner = mocha.run(() => finish());
    runner.on('pass', (t) => result.tests.push({ title: t.fullTitle(), status: 'passed' }));
    runner.on('pending', (t) => result.tests.push({ title: t.fullTitle(), status: 'pending' }));
    runner.on('fail', (t, err) => result.tests.push({
        title: t.fullTitle(),
        status: 'failed',
        hook: t.type === 'hook', // a failing before/after hook, not a test
        errorName: err && err.name,
        message: String(err && err.message).slice(0, 2000),
    }));
} catch (err) {
    // Syntax errors and bad requires land here, so the file never loaded.
    // Some loaders throw a plain string instead of an Error, so keep whatever was thrown
    const text = err instanceof Error ? `${err.name}: ${err.message}` : String(err);
    result.loadError = text.slice(0, 2000);
    finish();
}