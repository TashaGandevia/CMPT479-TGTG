import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';

import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';

describe('getConfigKeyContentHash', function () {
  let projectRoot;
  let counter = 0;
  let options;

  // Minimal fs wrapper over node's fs, enough for readConfig
  let inputFS = {
    readFile: (p, enc) => fs.promises.readFile(p, enc),
    readFileSync: (p, enc) => fs.readFileSync(p, enc),
    existsSync: p => fs.existsSync(p),
    exists: async p => fs.existsSync(p),
    stat: p => fs.promises.stat(p),
    statSync: p => fs.statSync(p),
    realpathSync: p => fs.realpathSync(p),
  };

  // The module keeps a global cache, so every test uses a unique file name.
  function writeConfig(content) {
    let name = `config-${process.pid}-${Date.now()}-${counter++}.json`;
    fs.writeFileSync(
      path.join(projectRoot, name),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
    return {name, projectPath: toProjectPath(projectRoot, path.join(projectRoot, name))};
  }

  before(function () {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfgkey-'));
    options = {inputFS, projectRoot};
  });

  after(function () {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  it('hashes object values with hashObject', async function () {
    let value = {a: 1, b: [1, 2, 3]};
    let {projectPath} = writeConfig({key: value});
    let result = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString(JSON.stringify(value))', async function () {
    let {projectPath} = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes numeric and boolean values', async function () {
    let {projectPath} = writeConfig({num: 42, bool: false});
    let num = await getConfigKeyContentHash(projectPath, 'num', options);
    let bool = await getConfigKeyContentHash(projectPath, 'bool', options);
    assert.strictEqual(num, hashString('42'));
    assert.strictEqual(bool, hashString('false'));
  });

  it('returns different hashes for different values', async function () {
    let a = writeConfig({key: {x: 1}});
    let b = writeConfig({key: {x: 2}});
    let ha = await getConfigKeyContentHash(a.projectPath, 'key', options);
    let hb = await getConfigKeyContentHash(b.projectPath, 'key', options);
    assert.notStrictEqual(ha, hb);
  });

  it('returns the same hash for equal values in different files', async function () {
    let a = writeConfig({key: {x: 1}});
    let b = writeConfig({key: {x: 1}});
    let ha = await getConfigKeyContentHash(a.projectPath, 'key', options);
    let hb = await getConfigKeyContentHash(b.projectPath, 'key', options);
    assert.strictEqual(ha, hb);
  });

  it('returns an empty string when the key is missing', async function () {
    let {projectPath} = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async function () {
    let {projectPath} = writeConfig({key: null});
    let result = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async function () {
    let name = `missing-${process.pid}-${Date.now()}-${counter++}.json`;
    let projectPath = toProjectPath(projectRoot, path.join(projectRoot, name));
    let result = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('caches results per file and key', async function () {
    let {name, projectPath} = writeConfig({key: {v: 1}});
    let first = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(first, hashObject({v: 1}));

    // Change the file on disk; the cached value should still be returned
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: {v: 2}}));
    let second = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache the empty result for a missing key', async function () {
    let {name, projectPath} = writeConfig({other: 1});
    let first = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(first, '');

    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: 'now'}));
    let second = await getConfigKeyContentHash(projectPath, 'key', options);
    assert.strictEqual(second, hashString(JSON.stringify('now')));
  });

  it('caches different keys of the same file separately', async function () {
    let {projectPath} = writeConfig({a: {x: 1}, b: {y: 2}});
    let ha = await getConfigKeyContentHash(projectPath, 'a', options);
    let hb = await getConfigKeyContentHash(projectPath, 'b', options);
    assert.strictEqual(ha, hashObject({x: 1}));
    assert.strictEqual(hb, hashObject({y: 2}));
    assert.notStrictEqual(ha, hb);
  });
});
