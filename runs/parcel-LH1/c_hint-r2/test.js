import assert from 'assert';
import os from 'os';
import path from 'path';
import nodeFS from 'fs';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath.js';

describe('getConfigKeyContentHash', () => {
  let projectRoot;
  let options;
  let counter = 0;

  function writeConfig(name, content) {
    nodeFS.writeFileSync(path.join(projectRoot, name), JSON.stringify(content));
    return toProjectPath(projectRoot, path.join(projectRoot, name));
  }

  function uniqueName(prefix) {
    // The module keeps a module-level cache, so use unique file names per test
    return `${prefix}-${process.pid}-${Date.now()}-${counter++}.json`;
  }

  before(() => {
    projectRoot = nodeFS.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfg-key-'));
    options = {
      inputFS: new NodeFS(),
      projectRoot,
    };
  });

  after(() => {
    nodeFS.rmSync(projectRoot, {recursive: true, force: true});
  });

  it('hashes object values with hashObject', async () => {
    let value = {a: 1, b: ['x', 'y']};
    let filePath = writeConfig(uniqueName('obj'), {myKey: value, other: 1});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive values with hashString of the JSON', async () => {
    let filePath = writeConfig(uniqueName('prim'), {myKey: 'hello'});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes numeric and boolean values', async () => {
    let filePath = writeConfig(uniqueName('num'), {n: 42, b: false});

    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'n', options),
      hashString('42'),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'b', options),
      hashString('false'),
    );
  });

  it('returns different hashes for different values', async () => {
    let filePath = writeConfig(uniqueName('diff'), {a: {x: 1}, b: {x: 2}});

    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);

    assert.notStrictEqual(a, b);
  });

  it('returns an empty string when the key is missing', async () => {
    let filePath = writeConfig(uniqueName('missing'), {other: 1});

    let result = await getConfigKeyContentHash(filePath, 'nope', options);

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async () => {
    let filePath = writeConfig(uniqueName('null'), {myKey: null});

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let filePath = toProjectPath(
      projectRoot,
      path.join(projectRoot, uniqueName('nonexistent')),
    );

    let result = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(result, '');
  });

  it('caches the hash for a file and key', async () => {
    let name = uniqueName('cache');
    let filePath = writeConfig(name, {myKey: {v: 1}});

    let first = await getConfigKeyContentHash(filePath, 'myKey', options);
    assert.strictEqual(first, hashObject({v: 1}));

    // Change the file on disk; the cached value should still be returned
    writeConfig(name, {myKey: {v: 2}});
    let second = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async () => {
    let name = uniqueName('nocache');
    let filePath = writeConfig(name, {other: 1});

    let first = await getConfigKeyContentHash(filePath, 'myKey', options);
    assert.strictEqual(first, '');

    writeConfig(name, {myKey: {v: 3}});
    let second = await getConfigKeyContentHash(filePath, 'myKey', options);

    assert.strictEqual(second, hashObject({v: 3}));
  });

  it('caches separately per key', async () => {
    let filePath = writeConfig(uniqueName('perkey'), {a: 'one', b: 'two'});

    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);

    assert.strictEqual(a, hashString(JSON.stringify('one')));
    assert.strictEqual(b, hashString(JSON.stringify('two')));
  });
});
