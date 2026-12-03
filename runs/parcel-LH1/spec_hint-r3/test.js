import assert from 'assert';
import os from 'os';
import path from 'path';
import nodeFs from 'fs';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

describe('getConfigKeyContentHash', function () {
  let projectRoot;
  let options;
  let counter = 0;

  before(function () {
    projectRoot = nodeFs.mkdtempSync(path.join(os.tmpdir(), 'cfg-key-hash-'));
    options = {
      inputFS: new NodeFS(),
      projectRoot,
    };
  });

  after(function () {
    nodeFs.rmSync(projectRoot, {recursive: true, force: true});
  });

  // Use unique file names so the module level cache never collides between tests.
  function writeConfig(content) {
    let name = `config-${counter++}.json`;
    nodeFs.writeFileSync(path.join(projectRoot, name), JSON.stringify(content));
    return {name, filePath: toProjectPath(projectRoot, path.join(projectRoot, name))};
  }

  it('hashes object values with hashObject', async function () {
    let value = {a: 1, b: ['x', 'y']};
    let {filePath} = writeConfig({key: value});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive values with hashString(JSON.stringify(value))', async function () {
    let {filePath} = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes numeric and boolean values', async function () {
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

  it('returns an empty string when the key is missing', async function () {
    let {filePath} = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(filePath, 'missing', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async function () {
    let {filePath} = writeConfig({key: null});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('returns different hashes for different values', async function () {
    let {filePath: p1} = writeConfig({key: {a: 1}});
    let {filePath: p2} = writeConfig({key: {a: 2}});
    let h1 = await getConfigKeyContentHash(p1, 'key', options);
    let h2 = await getConfigKeyContentHash(p2, 'key', options);
    assert.notStrictEqual(h1, h2);
  });

  it('caches the computed hash per file and key', async function () {
    let {name, filePath} = writeConfig({key: 'first'});
    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, hashString(JSON.stringify('first')));

    // Change the file on disk; the cached value should still be returned.
    nodeFs.writeFileSync(
      path.join(projectRoot, name),
      JSON.stringify({key: 'second'}),
    );
    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async function () {
    let {name, filePath} = writeConfig({});
    let empty = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(empty, '');

    nodeFs.writeFileSync(
      path.join(projectRoot, name),
      JSON.stringify({key: 'now-present'}),
    );
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('now-present')));
  });

  it('caches separately for different keys in the same file', async function () {
    let {filePath} = writeConfig({a: 'one', b: 'two'});
    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);
    assert.strictEqual(a, hashString(JSON.stringify('one')));
    assert.strictEqual(b, hashString(JSON.stringify('two')));
  });
});
