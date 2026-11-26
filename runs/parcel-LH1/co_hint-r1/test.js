import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath.js';

describe('getConfigKeyContentHash', () => {
  let projectRoot;
  let options;
  let counter = 0;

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

  // Each test uses a unique file name so the module-level cache doesn't leak between tests.
  function writeConfig(content) {
    let name = `config-${counter++}.json`;
    let abs = path.join(projectRoot, name);
    fs.writeFileSync(abs, JSON.stringify(content));
    return {abs, filePath: toProjectPath(projectRoot, abs)};
  }

  it('hashes object values with hashObject', async () => {
    let value = {a: 1, b: [1, 2, 3]};
    let {filePath} = writeConfig({key: value});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString of the JSON string', async () => {
    let {filePath} = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values with hashString of the JSON string', async () => {
    let {filePath} = writeConfig({num: 42, flag: false});
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'num', options),
      hashString('42'),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'flag', options),
      hashString('false'),
    );
  });

  it('returns different hashes for different values', async () => {
    let {filePath} = writeConfig({a: {x: 1}, b: {x: 2}});
    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);
    assert.notStrictEqual(a, b);
  });

  it('only hashes the requested key', async () => {
    let {filePath} = writeConfig({a: {x: 1}, other: 'whatever'});
    let result = await getConfigKeyContentHash(filePath, 'a', options);
    assert.strictEqual(result, hashObject({x: 1}));
  });

  it('returns an empty string when the key is missing', async () => {
    let {filePath} = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(filePath, 'missing', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async () => {
    let {filePath} = writeConfig({key: null});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let abs = path.join(projectRoot, `does-not-exist-${counter++}.json`);
    let filePath = toProjectPath(projectRoot, abs);
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('caches the hash for a file and key', async () => {
    let {abs, filePath} = writeConfig({key: {v: 1}});
    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, hashObject({v: 1}));

    fs.writeFileSync(abs, JSON.stringify({key: {v: 2}}));

    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async () => {
    let {abs, filePath} = writeConfig({other: 1});
    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, '');

    fs.writeFileSync(abs, JSON.stringify({key: {v: 1}}));

    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, hashObject({v: 1}));
  });

  it('caches separately per config key', async () => {
    let {filePath} = writeConfig({a: 'one', b: 'two'});
    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);
    assert.strictEqual(a, hashString(JSON.stringify('one')));
    assert.strictEqual(b, hashString(JSON.stringify('two')));
  });
});
