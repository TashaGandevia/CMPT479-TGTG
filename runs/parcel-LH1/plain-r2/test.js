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
      fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-LH1-')),
    );
    options = {
      inputFS: new NodeFS(),
      projectRoot,
    };
  });

  after(() => {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  // The function uses a module-level cache keyed on relative path + key,
  // so every test uses a unique file name.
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

  it('hashes primitive values with hashString of the JSON string', async () => {
    let {filePath} = writeConfig({name: 'hello'});
    let result = await getConfigKeyContentHash(filePath, 'name', options);
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes numeric and boolean values', async () => {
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

  it('returns different hashes for different values', async () => {
    let {filePath: p1} = writeConfig({key: {a: 1}});
    let {filePath: p2} = writeConfig({key: {a: 2}});
    let h1 = await getConfigKeyContentHash(p1, 'key', options);
    let h2 = await getConfigKeyContentHash(p2, 'key', options);
    assert.notStrictEqual(h1, h2);
  });

  it('returns equal hashes for equal values in different files', async () => {
    let {filePath: p1} = writeConfig({key: {a: 1}});
    let {filePath: p2} = writeConfig({key: {a: 1}});
    let h1 = await getConfigKeyContentHash(p1, 'key', options);
    let h2 = await getConfigKeyContentHash(p2, 'key', options);
    assert.strictEqual(h1, h2);
  });

  it('returns the cached value on subsequent calls', async () => {
    let {abs, filePath} = writeConfig({key: {a: 1}});
    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, hashObject({a: 1}));

    // Change the file on disk; the cached value should still be returned.
    fs.writeFileSync(abs, JSON.stringify({key: {a: 999}}));
    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async () => {
    let {abs, filePath} = writeConfig({other: 1});
    let first = await getConfigKeyContentHash(filePath, 'later', options);
    assert.strictEqual(first, '');

    fs.writeFileSync(abs, JSON.stringify({other: 1, later: 'now'}));
    let second = await getConfigKeyContentHash(filePath, 'later', options);
    assert.strictEqual(second, hashString(JSON.stringify('now')));
  });

  it('caches per config key within the same file', async () => {
    let {filePath} = writeConfig({a: {x: 1}, b: {x: 2}});
    let ha = await getConfigKeyContentHash(filePath, 'a', options);
    let hb = await getConfigKeyContentHash(filePath, 'b', options);
    assert.strictEqual(ha, hashObject({x: 1}));
    assert.strictEqual(hb, hashObject({x: 2}));
    assert.notStrictEqual(ha, hb);
  });
});
