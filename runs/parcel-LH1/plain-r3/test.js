import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

describe('getConfigKeyContentHash', () => {
  let projectRoot;
  let options;

  before(() => {
    projectRoot = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-config-key-hash-')),
    );
    options = {
      inputFS: new NodeFS(),
      projectRoot,
    };
  });

  after(() => {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  function writeConfig(name, content) {
    let abs = path.join(projectRoot, name);
    fs.writeFileSync(abs, JSON.stringify(content));
    return toProjectPath(projectRoot, abs);
  }

  it('returns hashObject of the value when the config key is an object', async () => {
    let value = {a: 1, b: ['x', 'y']};
    let filePath = writeConfig('object-key.json', {myKey: value});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, hashObject(value));
  });

  it('returns hashString of the JSON string when the value is a string', async () => {
    let filePath = writeConfig('string-key.json', {myKey: 'hello'});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes falsy non-null primitives instead of treating them as missing', async () => {
    let filePath = writeConfig('falsy-key.json', {flag: false, zero: 0});

    let flagHash = await getConfigKeyContentHash(filePath, 'flag', options);
    let zeroHash = await getConfigKeyContentHash(filePath, 'zero', options);

    assert.strictEqual(flagHash, hashString('false'));
    assert.strictEqual(zeroHash, hashString('0'));
  });

  it('returns an empty string when the key does not exist', async () => {
    let filePath = writeConfig('missing-key.json', {other: 1});

    let result = await getConfigKeyContentHash(filePath, 'nope', options);

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async () => {
    let filePath = writeConfig('null-key.json', {myKey: null});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, '');
  });

  it('returns different hashes for different values', async () => {
    let fileA = writeConfig('diff-a.json', {myKey: {v: 1}});
    let fileB = writeConfig('diff-b.json', {myKey: {v: 2}});

    let a = await getConfigKeyContentHash(fileA, 'myKey', options);
    let b = await getConfigKeyContentHash(fileB, 'myKey', options);

    assert.notStrictEqual(a, b);
  });

  it('returns different hashes for different keys in the same file', async () => {
    let filePath = writeConfig('two-keys.json', {k1: {v: 1}, k2: {v: 2}});

    let a = await getConfigKeyContentHash(filePath, 'k1', options);
    let b = await getConfigKeyContentHash(filePath, 'k2', options);

    assert.strictEqual(a, hashObject({v: 1}));
    assert.strictEqual(b, hashObject({v: 2}));
    assert.notStrictEqual(a, b);
  });

  it('caches the result per file and key', async () => {
    let filePath = writeConfig('cached.json', {myKey: {v: 1}});

    let first = await getConfigKeyContentHash(filePath, 'myKey', options);
    assert.strictEqual(first, hashObject({v: 1}));

    // Change the file on disk; cached value should still be returned.
    writeConfig('cached.json', {myKey: {v: 2}});
    let second = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async () => {
    let filePath = writeConfig('not-cached-missing.json', {other: 1});

    let first = await getConfigKeyContentHash(filePath, 'myKey', options);
    assert.strictEqual(first, '');

    writeConfig('not-cached-missing.json', {myKey: 'now here'});
    let second = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(second, hashString(JSON.stringify('now here')));
  });
});
