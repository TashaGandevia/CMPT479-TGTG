import assert from 'assert';
import sinon from 'sinon';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';

describe('getConfigKeyContentHash', function () {
  let projectRoot;
  let inputFS;
  let counter = 0;

  function uniqueName() {
    return `config-${process.pid}-${Date.now()}-${counter++}.json`;
  }

  function writeConfig(name, obj) {
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify(obj));
  }

  beforeEach(function () {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfg-key-'));
    inputFS = {
      readFile: sinon.spy((p, enc) => fs.promises.readFile(p, enc)),
      readFileSync: (p, enc) => fs.readFileSync(p, enc),
      exists: async p => fs.existsSync(p),
      existsSync: p => fs.existsSync(p),
      stat: p => fs.promises.stat(p),
      statSync: p => fs.statSync(p),
    };
  });

  afterEach(function () {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  it('hashes object values using hashObject', async function () {
    let name = uniqueName();
    let value = {a: 1, b: ['x', 'y']};
    writeConfig(name, {key: value, other: 'ignored'});

    let result = await getConfigKeyContentHash(name, 'key', {
      inputFS,
      projectRoot,
    });

    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive values using hashString of the JSON string', async function () {
    let name = uniqueName();
    writeConfig(name, {str: 'hello', num: 42});
    let options = {inputFS, projectRoot};

    let strResult = await getConfigKeyContentHash(name, 'str', options);
    let numResult = await getConfigKeyContentHash(name, 'num', options);

    assert.strictEqual(strResult, hashString(JSON.stringify('hello')));
    assert.strictEqual(numResult, hashString(JSON.stringify(42)));
    assert.notStrictEqual(strResult, numResult);
  });

  it('returns an empty string when the key is missing', async function () {
    let name = uniqueName();
    writeConfig(name, {present: 1});

    let result = await getConfigKeyContentHash(name, 'absent', {
      inputFS,
      projectRoot,
    });

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async function () {
    let name = uniqueName();
    writeConfig(name, {nothing: null});

    let result = await getConfigKeyContentHash(name, 'nothing', {
      inputFS,
      projectRoot,
    });

    assert.strictEqual(result, '');
  });

  it('caches the hash and does not re-read the file on subsequent calls', async function () {
    let name = uniqueName();
    writeConfig(name, {key: {v: 1}});
    let options = {inputFS, projectRoot};

    let first = await getConfigKeyContentHash(name, 'key', options);
    let callsAfterFirst = inputFS.readFile.callCount;
    assert.ok(callsAfterFirst >= 1);

    // Change the file on disk; cached value should still be returned
    writeConfig(name, {key: {v: 2}});
    let second = await getConfigKeyContentHash(name, 'key', options);

    assert.strictEqual(second, first);
    assert.strictEqual(inputFS.readFile.callCount, callsAfterFirst);
  });

  it('does not cache empty results for missing keys', async function () {
    let name = uniqueName();
    writeConfig(name, {});
    let options = {inputFS, projectRoot};

    let missing = await getConfigKeyContentHash(name, 'key', options);
    assert.strictEqual(missing, '');

    writeConfig(name, {key: 'now-here'});
    let found = await getConfigKeyContentHash(name, 'key', options);

    assert.strictEqual(found, hashString(JSON.stringify('now-here')));
  });

  it('caches separately per config key', async function () {
    let name = uniqueName();
    writeConfig(name, {a: {x: 1}, b: {x: 2}});
    let options = {inputFS, projectRoot};

    let a = await getConfigKeyContentHash(name, 'a', options);
    let b = await getConfigKeyContentHash(name, 'b', options);

    assert.strictEqual(a, hashObject({x: 1}));
    assert.strictEqual(b, hashObject({x: 2}));
    assert.notStrictEqual(a, b);
  });
});
