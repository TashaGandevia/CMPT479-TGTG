import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

const projectRoot = path.resolve('/tgtg-project-root');

function makeFS(files) {
  let readFile = sinon.spy(async p => {
    if (Object.prototype.hasOwnProperty.call(files, p)) {
      return files[p];
    }
    let err = new Error('ENOENT: ' + p);
    err.code = 'ENOENT';
    throw err;
  });
  return {
    readFile,
    readFileSync: p => {
      if (Object.prototype.hasOwnProperty.call(files, p)) return files[p];
      let err = new Error('ENOENT: ' + p);
      err.code = 'ENOENT';
      throw err;
    },
    exists: async p => Object.prototype.hasOwnProperty.call(files, p),
    existsSync: p => Object.prototype.hasOwnProperty.call(files, p),
    stat: async p => {
      if (Object.prototype.hasOwnProperty.call(files, p)) {
        return {isFile: () => true, isDirectory: () => false};
      }
      let err = new Error('ENOENT: ' + p);
      err.code = 'ENOENT';
      throw err;
    },
  };
}

function makeOptions(files) {
  let inputFS = makeFS(files);
  return {options: {inputFS, projectRoot}, inputFS};
}

describe('getConfigKeyContentHash', () => {
  it('returns hashObject of the value when the config key is an object', async () => {
    let name = 'tgtg-object.json';
    let value = {a: 1, b: ['x', 'y']};
    let {options} = makeOptions({
      [path.join(projectRoot, name)]: JSON.stringify({key: value}),
    });
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );
    assert.strictEqual(result, hashObject(value));
  });

  it('returns hashString of JSON for primitive values', async () => {
    let name = 'tgtg-primitive.json';
    let {options} = makeOptions({
      [path.join(projectRoot, name)]: JSON.stringify({
        str: 'hello',
        num: 42,
        bool: false,
      }),
    });
    let fp = toProjectPath(projectRoot, path.join(projectRoot, name));
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'str', options),
      hashString(JSON.stringify('hello')),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'num', options),
      hashString(JSON.stringify(42)),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'bool', options),
      hashString(JSON.stringify(false)),
    );
  });

  it('returns an empty string when the key is missing', async () => {
    let name = 'tgtg-missing-key.json';
    let {options} = makeOptions({
      [path.join(projectRoot, name)]: JSON.stringify({other: 1}),
    });
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'nope',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async () => {
    let name = 'tgtg-null-key.json';
    let {options} = makeOptions({
      [path.join(projectRoot, name)]: JSON.stringify({key: null}),
    });
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, name)),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let {options} = makeOptions({});
    let result = await getConfigKeyContentHash(
      toProjectPath(projectRoot, path.join(projectRoot, 'tgtg-nofile.json')),
      'key',
      options,
    );
    assert.strictEqual(result, '');
  });

  it('caches the hash so the file is read only once per file and key', async () => {
    let name = 'tgtg-cache.json';
    let abs = path.join(projectRoot, name);
    let {options, inputFS} = makeOptions({
      [abs]: JSON.stringify({key: {v: 1}}),
    });
    let fp = toProjectPath(projectRoot, abs);
    let first = await getConfigKeyContentHash(fp, 'key', options);
    let callsAfterFirst = inputFS.readFile.callCount;
    assert(callsAfterFirst > 0);
    let second = await getConfigKeyContentHash(fp, 'key', options);
    assert.strictEqual(second, first);
    assert.strictEqual(inputFS.readFile.callCount, callsAfterFirst);
  });

  it('uses the cached value even if the file changes later', async () => {
    let name = 'tgtg-cache-stale.json';
    let abs = path.join(projectRoot, name);
    let files = {[abs]: JSON.stringify({key: 'one'})};
    let {options} = makeOptions(files);
    let fp = toProjectPath(projectRoot, abs);
    let first = await getConfigKeyContentHash(fp, 'key', options);
    files[abs] = JSON.stringify({key: 'two'});
    let second = await getConfigKeyContentHash(fp, 'key', options);
    assert.strictEqual(second, first);
    assert.strictEqual(first, hashString(JSON.stringify('one')));
  });

  it('does not cache empty results', async () => {
    let name = 'tgtg-nocache-empty.json';
    let abs = path.join(projectRoot, name);
    let files = {[abs]: JSON.stringify({})};
    let {options} = makeOptions(files);
    let fp = toProjectPath(projectRoot, abs);
    assert.strictEqual(await getConfigKeyContentHash(fp, 'key', options), '');
    files[abs] = JSON.stringify({key: 'now-here'});
    assert.strictEqual(
      await getConfigKeyContentHash(fp, 'key', options),
      hashString(JSON.stringify('now-here')),
    );
  });

  it('caches separately per config key', async () => {
    let name = 'tgtg-per-key.json';
    let abs = path.join(projectRoot, name);
    let {options} = makeOptions({
      [abs]: JSON.stringify({a: 'A', b: 'B'}),
    });
    let fp = toProjectPath(projectRoot, abs);
    let a = await getConfigKeyContentHash(fp, 'a', options);
    let b = await getConfigKeyContentHash(fp, 'b', options);
    assert.notStrictEqual(a, b);
    assert.strictEqual(a, hashString(JSON.stringify('A')));
    assert.strictEqual(b, hashString(JSON.stringify('B')));
  });

  it('caches separately per file path', async () => {
    let abs1 = path.join(projectRoot, 'tgtg-file1.json');
    let abs2 = path.join(projectRoot, 'tgtg-file2.json');
    let {options} = makeOptions({
      [abs1]: JSON.stringify({key: 'first'}),
      [abs2]: JSON.stringify({key: 'second'}),
    });
    let r1 = await getConfigKeyContentHash(
      toProjectPath(projectRoot, abs1),
      'key',
      options,
    );
    let r2 = await getConfigKeyContentHash(
      toProjectPath(projectRoot, abs2),
      'key',
      options,
    );
    assert.strictEqual(r1, hashString(JSON.stringify('first')));
    assert.strictEqual(r2, hashString(JSON.stringify('second')));
  });
});
