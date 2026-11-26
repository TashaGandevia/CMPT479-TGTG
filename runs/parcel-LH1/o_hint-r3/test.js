import assert from 'assert';
import sinon from 'sinon';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';

describe('getConfigKeyContentHash', () => {
  let tmpDir;
  let counter = 0;
  let inputFS;

  // The module-level cache is keyed by relative path + key, so each test uses
  // its own unique file name.
  function uniqueName() {
    return `cfg-${process.pid}-${Date.now()}-${counter++}.json`;
  }

  function makeOptions() {
    return {inputFS, projectRoot: tmpDir};
  }

  function writeConfig(name, obj) {
    fs.writeFileSync(path.join(tmpDir, name), JSON.stringify(obj));
  }

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfgkey-'));
    inputFS = {
      readFile: sinon.spy((p, enc) => fs.promises.readFile(p, enc)),
      readFileSync: (p, enc) => fs.readFileSync(p, enc),
      exists: async p => fs.existsSync(p),
      existsSync: p => fs.existsSync(p),
      stat: p => fs.promises.stat(p),
      statSync: p => fs.statSync(p),
      readdir: p => fs.promises.readdir(p),
      readdirSync: p => fs.readdirSync(p),
      realpath: p => fs.promises.realpath(p),
      realpathSync: p => fs.realpathSync(p),
      cwd: () => process.cwd(),
    };
  });

  afterEach(() => {
    fs.rmSync(tmpDir, {recursive: true, force: true});
  });

  it('hashes object values with hashObject', async () => {
    let name = uniqueName();
    let value = {a: 1, b: ['x', 'y'], c: {d: true}};
    writeConfig(name, {mykey: value, other: 'zzz'});

    let result = await getConfigKeyContentHash(name, 'mykey', makeOptions());

    assert.strictEqual(result, hashObject(value));
  });

  it('hashes string values with hashString of the JSON representation', async () => {
    let name = uniqueName();
    writeConfig(name, {mykey: 'hello'});

    let result = await getConfigKeyContentHash(name, 'mykey', makeOptions());

    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values with hashString of the JSON representation', async () => {
    let name = uniqueName();
    writeConfig(name, {num: 42, flag: false});

    let num = await getConfigKeyContentHash(name, 'num', makeOptions());
    let flag = await getConfigKeyContentHash(name, 'flag', makeOptions());

    assert.strictEqual(num, hashString('42'));
    assert.strictEqual(flag, hashString('false'));
  });

  it('returns different hashes for different keys and values', async () => {
    let name = uniqueName();
    writeConfig(name, {a: {x: 1}, b: {x: 2}});

    let a = await getConfigKeyContentHash(name, 'a', makeOptions());
    let b = await getConfigKeyContentHash(name, 'b', makeOptions());

    assert.notStrictEqual(a, b);
    assert.ok(a.length > 0);
    assert.ok(b.length > 0);
  });

  it('returns an empty string when the key is missing from the config', async () => {
    let name = uniqueName();
    writeConfig(name, {present: 1});

    let result = await getConfigKeyContentHash(name, 'absent', makeOptions());

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async () => {
    let name = uniqueName();
    writeConfig(name, {nullKey: null});

    let result = await getConfigKeyContentHash(name, 'nullKey', makeOptions());

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let name = uniqueName();

    let result = await getConfigKeyContentHash(name, 'mykey', makeOptions());

    assert.strictEqual(result, '');
  });

  it('caches the hash and does not re-read the file on subsequent calls', async () => {
    let name = uniqueName();
    writeConfig(name, {mykey: {v: 1}});

    let first = await getConfigKeyContentHash(name, 'mykey', makeOptions());
    let readsAfterFirst = inputFS.readFile.callCount;
    assert.ok(readsAfterFirst > 0);

    // Change the file on disk; cached value should still be returned.
    writeConfig(name, {mykey: {v: 2}});
    let second = await getConfigKeyContentHash(name, 'mykey', makeOptions());

    assert.strictEqual(second, first);
    assert.strictEqual(inputFS.readFile.callCount, readsAfterFirst);
  });

  it('does not cache empty results for missing keys', async () => {
    let name = uniqueName();
    writeConfig(name, {other: 1});

    let first = await getConfigKeyContentHash(name, 'later', makeOptions());
    assert.strictEqual(first, '');

    writeConfig(name, {other: 1, later: 'now here'});
    let second = await getConfigKeyContentHash(name, 'later', makeOptions());

    assert.strictEqual(second, hashString(JSON.stringify('now here')));
  });

  it('caches separately per key within the same file', async () => {
    let name = uniqueName();
    writeConfig(name, {a: 'one', b: 'two'});

    let a = await getConfigKeyContentHash(name, 'a', makeOptions());
    let b = await getConfigKeyContentHash(name, 'b', makeOptions());

    assert.strictEqual(a, hashString(JSON.stringify('one')));
    assert.strictEqual(b, hashString(JSON.stringify('two')));
  });
});
