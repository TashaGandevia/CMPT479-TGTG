import assert from 'assert';
import sinon from 'sinon';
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
  let inputFS;
  let options;
  let counter = 0;

  function writeConfig(name, content) {
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify(content));
  }

  // The function uses a module-level cache keyed by relative path + key,
  // so each test uses a unique file name.
  function uniqueName() {
    return `config-${process.pid}-${Date.now()}-${counter++}.json`;
  }

  beforeEach(() => {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-cfg-key-'));
    inputFS = new NodeFS();
    options = {inputFS, projectRoot};
  });

  afterEach(() => {
    sinon.restore();
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  it('returns hashObject of the value when the config key is an object', async () => {
    let name = uniqueName();
    let value = {a: 1, b: ['x', 'y']};
    writeConfig(name, {key: value});

    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );

    assert.strictEqual(result, hashObject(value));
  });

  it('returns hashString of the JSON string when the value is a string', async () => {
    let name = uniqueName();
    writeConfig(name, {key: 'hello'});

    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );

    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes primitive numbers and booleans via JSON.stringify', async () => {
    let name = uniqueName();
    writeConfig(name, {num: 42, flag: false});
    let filePath = toProjectPath(projectRoot, path.join(projectRoot, name));

    let num = await getConfigKeyContentHash(filePath, 'num', options);
    let flag = await getConfigKeyContentHash(filePath, 'flag', options);

    assert.strictEqual(num, hashString('42'));
    assert.strictEqual(flag, hashString('false'));
    assert.notStrictEqual(num, flag);
  });

  it('returns an empty string when the key is missing from the config', async () => {
    let name = uniqueName();
    writeConfig(name, {other: 1});

    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'missing',
      options,
    );

    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key value is null', async () => {
    let name = uniqueName();
    writeConfig(name, {key: null});

    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );

    assert.strictEqual(result, '');
  });

  it('caches the hash and does not re-read the file on subsequent calls', async () => {
    let name = uniqueName();
    writeConfig(name, {key: {v: 1}});
    let filePath = toProjectPath(projectRoot, path.join(projectRoot, name));

    let first = await getConfigKeyContentHash(filePath, 'key', options);

    // Change the file on disk and spy on reads
    writeConfig(name, {key: {v: 2}});
    let readSpy = sinon.spy(inputFS, 'readFile');

    let second = await getConfigKeyContentHash(filePath, 'key', options);

    assert.strictEqual(second, first);
    assert.strictEqual(second, hashObject({v: 1}));
    assert.strictEqual(readSpy.callCount, 0);
  });

  it('uses separate cache entries for different keys in the same file', async () => {
    let name = uniqueName();
    writeConfig(name, {a: {x: 1}, b: {x: 2}});
    let filePath = toProjectPath(projectRoot, path.join(projectRoot, name));

    let a = await getConfigKeyContentHash(filePath, 'a', options);
    let b = await getConfigKeyContentHash(filePath, 'b', options);

    assert.strictEqual(a, hashObject({x: 1}));
    assert.strictEqual(b, hashObject({x: 2}));
    assert.notStrictEqual(a, b);
  });

  it('does not cache the empty result for a missing key', async () => {
    let name = uniqueName();
    writeConfig(name, {});
    let filePath = toProjectPath(projectRoot, path.join(projectRoot, name));

    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, '');

    writeConfig(name, {key: {added: true}});

    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, hashObject({added: true}));
  });

  it('reads the file through options.inputFS', async () => {
    let name = uniqueName();
    writeConfig(name, {key: 'value'});
    let filePath = toProjectPath(projectRoot, path.join(projectRoot, name));
    let readSpy = sinon.spy(inputFS, 'readFile');

    await getConfigKeyContentHash(filePath, 'key', options);

    assert(readSpy.called);
  });
});
