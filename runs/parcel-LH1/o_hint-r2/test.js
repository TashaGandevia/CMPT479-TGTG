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
  let counter = 0;
  let inputFS = new NodeFS();

  before(() => {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfg-key-'));
  });

  after(() => {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  function options() {
    return {inputFS, projectRoot};
  }

  // The function uses a module-level cache keyed by relative path + key,
  // so every test uses a unique file name.
  function writeConfig(content) {
    let name = `config-${counter++}.json`;
    fs.writeFileSync(
      path.join(projectRoot, name),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
    return {name, projectPath: toProjectPath(projectRoot, path.join(projectRoot, name))};
  }

  it('hashes object values with hashObject', async () => {
    let value = {a: 1, b: [1, 2, 3]};
    let {projectPath} = writeConfig({key: value});
    let result = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString(JSON.stringify(value))', async () => {
    let {projectPath} = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values', async () => {
    let {projectPath} = writeConfig({num: 42, bool: false});
    let num = await getConfigKeyContentHash(projectPath, 'num', options());
    let bool = await getConfigKeyContentHash(projectPath, 'bool', options());
    assert.strictEqual(num, hashString('42'));
    assert.strictEqual(bool, hashString('false'));
  });

  it('returns different hashes for different values', async () => {
    let a = writeConfig({key: {x: 1}});
    let b = writeConfig({key: {x: 2}});
    let ha = await getConfigKeyContentHash(a.projectPath, 'key', options());
    let hb = await getConfigKeyContentHash(b.projectPath, 'key', options());
    assert.notStrictEqual(ha, hb);
  });

  it('only hashes the requested key', async () => {
    let {projectPath} = writeConfig({one: {a: 1}, two: {b: 2}});
    let one = await getConfigKeyContentHash(projectPath, 'one', options());
    let two = await getConfigKeyContentHash(projectPath, 'two', options());
    assert.strictEqual(one, hashObject({a: 1}));
    assert.strictEqual(two, hashObject({b: 2}));
  });

  it('returns an empty string when the key is missing', async () => {
    let {projectPath} = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(projectPath, 'missing', options());
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async () => {
    let {projectPath} = writeConfig({key: null});
    let result = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let projectPath = toProjectPath(
      projectRoot,
      path.join(projectRoot, `does-not-exist-${counter++}.json`),
    );
    let result = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(result, '');
  });

  it('caches the hash so later file changes are not observed', async () => {
    let {name, projectPath} = writeConfig({key: {v: 1}});
    let first = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(first, hashObject({v: 1}));

    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: {v: 2}}));
    let second = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(second, first);
  });

  it('does not cache the empty result for missing keys', async () => {
    let {name, projectPath} = writeConfig({other: 1});
    let first = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(first, '');

    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: 'now-here'}));
    let second = await getConfigKeyContentHash(projectPath, 'key', options());
    assert.strictEqual(second, hashString(JSON.stringify('now-here')));
  });

  it('caches per config key', async () => {
    let {projectPath} = writeConfig({a: {x: 1}, b: {x: 2}});
    let a1 = await getConfigKeyContentHash(projectPath, 'a', options());
    let b1 = await getConfigKeyContentHash(projectPath, 'b', options());
    let a2 = await getConfigKeyContentHash(projectPath, 'a', options());
    assert.notStrictEqual(a1, b1);
    assert.strictEqual(a1, a2);
  });
});
