import assert from 'assert';
import fs from 'fs';
import os from 'os';
import path from 'path';
import sinon from 'sinon';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

// Minimal node-fs-backed adapter implementing the FileSystem methods readConfig may use.
function createNodeFS() {
  return {
    readFile: (p, enc) => fs.promises.readFile(p, enc),
    readFileSync: (p, enc) => fs.readFileSync(p, enc),
    stat: p => fs.promises.stat(p),
    statSync: p => fs.statSync(p),
    exists: async p => fs.existsSync(p),
    existsSync: p => fs.existsSync(p),
    realpath: p => fs.promises.realpath(p),
    realpathSync: p => fs.realpathSync(p),
    readdir: (p, o) => fs.promises.readdir(p, o),
    readdirSync: (p, o) => fs.readdirSync(p, o),
    cwd: () => process.cwd(),
  };
}

describe('getConfigKeyContentHash', () => {
  let tmpDir;
  let counter = 0;
  let options;

  function uniqueName() {
    return `config-${process.pid}-${Date.now()}-${counter++}.json`;
  }

  function writeConfig(name, content) {
    fs.writeFileSync(
      path.join(tmpDir, name),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
  }

  function projectPath(name) {
    return toProjectPath(tmpDir, path.join(tmpDir, name));
  }

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfgkey-'));
    options = {
      inputFS: createNodeFS(),
      projectRoot: tmpDir,
    };
  });

  afterEach(() => {
    sinon.restore();
    fs.rmSync(tmpDir, {recursive: true, force: true});
  });

  it('hashes object values with hashObject', async () => {
    let name = uniqueName();
    let value = {a: 1, b: ['x', 'y']};
    writeConfig(name, {myKey: value});

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString of the JSON', async () => {
    let name = uniqueName();
    writeConfig(name, {myKey: 'hello'});

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values', async () => {
    let name = uniqueName();
    writeConfig(name, {num: 42, bool: false});

    let num = await getConfigKeyContentHash(projectPath(name), 'num', options);
    let bool = await getConfigKeyContentHash(
      projectPath(name),
      'bool',
      options,
    );

    assert.strictEqual(num, hashString('42'));
    assert.strictEqual(bool, hashString('false'));
  });

  it('returns a non-empty string for an existing key', async () => {
    let name = uniqueName();
    writeConfig(name, {myKey: {a: 1}});

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(typeof result, 'string');
    assert.notStrictEqual(result, '');
  });

  it('returns an empty string when the key is missing', async () => {
    let name = uniqueName();
    writeConfig(name, {other: 1});

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async () => {
    let name = uniqueName();
    writeConfig(name, {myKey: null});

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let name = uniqueName();

    let result = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(result, '');
  });

  it('returns different hashes for different values', async () => {
    let name = uniqueName();
    writeConfig(name, {a: {x: 1}, b: {x: 2}});

    let a = await getConfigKeyContentHash(projectPath(name), 'a', options);
    let b = await getConfigKeyContentHash(projectPath(name), 'b', options);

    assert.notStrictEqual(a, b);
  });

  it('returns the same hash for equal values under different keys', async () => {
    let name = uniqueName();
    writeConfig(name, {a: {x: 1}, b: {x: 1}});

    let a = await getConfigKeyContentHash(projectPath(name), 'a', options);
    let b = await getConfigKeyContentHash(projectPath(name), 'b', options);

    assert.strictEqual(a, b);
  });

  it('caches the hash for subsequent calls with the same file and key', async () => {
    let name = uniqueName();
    writeConfig(name, {myKey: {v: 1}});

    let first = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    // Change the file on disk; cached value should still be returned.
    writeConfig(name, {myKey: {v: 2}});

    let second = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );

    assert.strictEqual(first, hashObject({v: 1}));
    assert.strictEqual(second, first);
  });

  it('does not cache empty results for missing keys', async () => {
    let name = uniqueName();
    writeConfig(name, {other: 1});

    let first = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );
    assert.strictEqual(first, '');

    writeConfig(name, {myKey: {v: 1}});

    let second = await getConfigKeyContentHash(
      projectPath(name),
      'myKey',
      options,
    );
    assert.strictEqual(second, hashObject({v: 1}));
  });

  it('caches per key within the same file', async () => {
    let name = uniqueName();
    writeConfig(name, {a: {v: 1}, b: {v: 2}});

    let a = await getConfigKeyContentHash(projectPath(name), 'a', options);

    writeConfig(name, {a: {v: 10}, b: {v: 20}});

    let b = await getConfigKeyContentHash(projectPath(name), 'b', options);
    let aAgain = await getConfigKeyContentHash(
      projectPath(name),
      'a',
      options,
    );

    assert.strictEqual(a, hashObject({v: 1}));
    assert.strictEqual(b, hashObject({v: 20}));
    assert.strictEqual(aAgain, a);
  });
});
