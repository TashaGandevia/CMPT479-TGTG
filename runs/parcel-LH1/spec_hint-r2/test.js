import assert from 'assert';
import os from 'os';
import path from 'path';
import fs from 'fs';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {createProjectPath} from '../packages/core/core/src/projectPath.js';

describe('getConfigKeyContentHash', () => {
  let projectRoot;
  let options;
  let counter = 0;

  // The function keeps a module-level cache keyed by file path + config key,
  // so every test uses a unique file name.
  function writeConfig(content) {
    let name = `config-${process.pid}-${counter++}.json`;
    fs.writeFileSync(
      path.join(projectRoot, name),
      typeof content === 'string' ? content : JSON.stringify(content),
    );
    return name;
  }

  before(() => {
    projectRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-ckch-'));
    options = {
      inputFS: new NodeFS(),
      projectRoot,
    };
  });

  after(() => {
    fs.rmSync(projectRoot, {recursive: true, force: true});
  });

  it('returns hashObject of the value when the config key is an object', async () => {
    let value = {a: 1, b: ['x', 'y']};
    let name = writeConfig({key: value});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, hashObject(value));
  });

  it('returns hashString of the JSON for a primitive string value', async () => {
    let name = writeConfig({key: 'hello'});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('returns hashString of the JSON for a number value', async () => {
    let name = writeConfig({key: 42});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, hashString('42'));
  });

  it('handles boolean false values (not null)', async () => {
    let name = writeConfig({key: false});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, hashString('false'));
  });

  it('returns an empty string when the key is missing', async () => {
    let name = writeConfig({other: 1});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async () => {
    let name = writeConfig({key: null});
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let name = `missing-${process.pid}-${counter++}.json`;
    let result = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns different hashes for different values', async () => {
    let name1 = writeConfig({key: {a: 1}});
    let name2 = writeConfig({key: {a: 2}});
    let h1 = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name1),
      'key',
      options,
    );
    let h2 = await getConfigKeyContentHash(
      createProjectPath(projectRoot, name2),
      'key',
      options,
    );
    assert.notStrictEqual(h1, h2);
  });

  it('hashes each key of the same file independently', async () => {
    let name = writeConfig({a: {x: 1}, b: 'str'});
    let p = createProjectPath(projectRoot, name);
    let ha = await getConfigKeyContentHash(p, 'a', options);
    let hb = await getConfigKeyContentHash(p, 'b', options);
    assert.strictEqual(ha, hashObject({x: 1}));
    assert.strictEqual(hb, hashString('"str"'));
  });

  it('caches the result for the same file and key', async () => {
    let name = writeConfig({key: {v: 1}});
    let p = createProjectPath(projectRoot, name);
    let first = await getConfigKeyContentHash(p, 'key', options);
    assert.strictEqual(first, hashObject({v: 1}));

    // Change the file on disk; cached value should still be returned.
    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: {v: 2}}));
    let second = await getConfigKeyContentHash(p, 'key', options);
    assert.strictEqual(second, first);
  });

  it('does not cache the empty result for a missing key', async () => {
    let name = writeConfig({other: 1});
    let p = createProjectPath(projectRoot, name);
    assert.strictEqual(await getConfigKeyContentHash(p, 'key', options), '');

    fs.writeFileSync(path.join(projectRoot, name), JSON.stringify({key: 'now'}));
    let result = await getConfigKeyContentHash(p, 'key', options);
    assert.strictEqual(result, hashString('"now"'));
  });

  it('does not read the file when a cached value exists', async () => {
    let name = writeConfig({key: 'abc'});
    let p = createProjectPath(projectRoot, name);
    let first = await getConfigKeyContentHash(p, 'key', options);

    let brokenOptions = {
      projectRoot,
      inputFS: {
        readFile() {
          throw new Error('should not be called');
        },
        exists() {
          throw new Error('should not be called');
        },
        readFileSync() {
          throw new Error('should not be called');
        },
      },
    };
    let second = await getConfigKeyContentHash(p, 'key', brokenOptions);
    assert.strictEqual(second, first);
  });
});
