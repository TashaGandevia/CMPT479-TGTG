import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

function makeFS() {
  return {
    readFile: (p, enc) => fs.promises.readFile(p, enc),
    readFileSync: (p, enc) => fs.readFileSync(p, enc),
    exists: async p => fs.existsSync(p),
    existsSync: p => fs.existsSync(p),
    stat: p => fs.promises.stat(p),
    statSync: p => fs.statSync(p),
    readdir: (p, o) => fs.promises.readdir(p, o),
    readdirSync: (p, o) => fs.readdirSync(p, o),
    realpath: p => fs.promises.realpath(p),
    realpathSync: p => fs.realpathSync(p),
  };
}

describe('getConfigKeyContentHash', function () {
  let projectRoot;
  let options;
  let counter = 0;

  beforeEach(function () {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfgkey-'));
    options = {inputFS: makeFS(), projectRoot};
  });

  afterEach(function () {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  // The cache is module-level and keyed by relative path + key, so use
  // unique file names per test to avoid cross-test pollution.
  function writeConfig(content) {
    let name = `config-${process.pid}-${Date.now()}-${counter++}.json`;
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify(content));
    return name;
  }

  function rewrite(name, content) {
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify(content));
  }

  it('hashes object values with hashObject', async function () {
    let value = {a: 1, b: [1, 2, 3]};
    let name = writeConfig({key: value});
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString of JSON', async function () {
    let name = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values with hashString of JSON', async function () {
    let name = writeConfig({num: 42, bool: false});
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'num', options),
      hashString('42'),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'bool', options),
      hashString('false'),
    );
  });

  it('returns different hashes for different values', async function () {
    let name = writeConfig({a: {x: 1}, b: {x: 2}});
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    let a = await getConfigKeyContentHash(fp, 'a', options);
    let b = await getConfigKeyContentHash(fp, 'b', options);
    assert.notStrictEqual(a, b);
  });

  it('returns an empty string when the key is missing', async function () {
    let name = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'missing',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async function () {
    let name = writeConfig({key: null});
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('caches the hash for the same file and key', async function () {
    let name = writeConfig({key: {v: 1}});
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    let first = await getConfigKeyContentHash(fp, 'key', options);
    assert.strictEqual(first, hashObject({v: 1}));

    rewrite(name, {key: {v: 2}});
    let second = await getConfigKeyContentHash(fp, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async function () {
    let name = writeConfig({});
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    assert.strictEqual(await getConfigKeyContentHash(fp, 'key', options), '');

    rewrite(name, {key: {v: 3}});
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'key', options),
      hashObject({v: 3}),
    );
  });

  it('caches separately per key within the same file', async function () {
    let name = writeConfig({a: 'one', b: 'two'});
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    let a = await getConfigKeyContentHash(fp, 'a', options);
    let b = await getConfigKeyContentHash(fp, 'b', options);
    assert.strictEqual(a, hashString(JSON.stringify('one')));
    assert.strictEqual(b, hashString(JSON.stringify('two')));
  });
});
