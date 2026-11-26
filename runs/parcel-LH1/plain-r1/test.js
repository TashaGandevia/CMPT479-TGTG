import assert from 'assert';
import sinon from 'sinon';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {NodeFS} from '@parcel/fs';
import {hashObject} from '@parcel/utils';
import {hashString} from '@parcel/rust';
import {getConfigKeyContentHash} from '../packages/core/core/src/requests/ConfigRequest.js';
import {toProjectPath} from '../packages/core/core/src/projectPath';

describe('getConfigKeyContentHash', () => {
  let tmpRoots = [];
  let inputFS;

  function makeRoot() {
    let dir = fs.realpathSync(
      fs.mkdtempSync(path.join(os.tmpdir(), 'parcel-LH1-')),
    );
    tmpRoots.push(dir);
    return dir;
  }

  function setup(config, fileName = 'config.json') {
    let projectRoot = makeRoot();
    let abs = path.join(projectRoot, fileName);
    if (config !== undefined) {
      fs.writeFileSync(abs, JSON.stringify(config));
    }
    return {
      projectRoot,
      abs,
      filePath: toProjectPath(projectRoot, abs),
      options: {inputFS, projectRoot},
    };
  }

  beforeEach(() => {
    inputFS = new NodeFS();
  });

  afterEach(() => {
    sinon.restore();
  });

  after(() => {
    for (let dir of tmpRoots) {
      fs.rmSync(dir, {recursive: true, force: true});
    }
  });

  it('hashes object values with hashObject', async () => {
    let value = {a: 1, b: [1, 2, 3]};
    let {filePath, options} = setup({key: value});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashObject(value));
  });

  it('hashes primitive string values with hashString of the JSON', async () => {
    let {filePath, options} = setup({key: 'hello'});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('hello')));
  });

  it('hashes number and boolean values', async () => {
    let {filePath, options} = setup({num: 42, flag: false});
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'num', options),
      hashString('42'),
    );
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'flag', options),
      hashString('false'),
    );
  });

  it('returns different hashes for different values', async () => {
    let a = setup({key: {x: 1}});
    let b = setup({key: {x: 2}});
    let ha = await getConfigKeyContentHash(a.filePath, 'key', a.options);
    let hb = await getConfigKeyContentHash(b.filePath, 'key', b.options);
    assert.notStrictEqual(ha, hb);
  });

  it('returns an empty string when the key is missing', async () => {
    let {filePath, options} = setup({other: 1});
    let result = await getConfigKeyContentHash(filePath, 'missing', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the key is null', async () => {
    let {filePath, options} = setup({key: null});
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('returns an empty string when the config file does not exist', async () => {
    let {filePath, options} = setup(undefined, 'does-not-exist.json');
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, '');
  });

  it('caches the hash and does not re-read the file', async () => {
    let {filePath, options, abs} = setup({key: {v: 1}});
    let first = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(first, hashObject({v: 1}));

    // Change the file on disk; cached value should still be returned.
    fs.writeFileSync(abs, JSON.stringify({key: {v: 2}}));
    let spy = sinon.spy(inputFS, 'readFile');
    let second = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(second, first);
    assert.strictEqual(spy.callCount, 0);
  });

  it('does not cache empty results', async () => {
    let {filePath, options, abs} = setup({other: 1});
    assert.strictEqual(
      await getConfigKeyContentHash(filePath, 'key', options),
      '',
    );

    fs.writeFileSync(abs, JSON.stringify({key: 'now-present'}));
    let result = await getConfigKeyContentHash(filePath, 'key', options);
    assert.strictEqual(result, hashString(JSON.stringify('now-present')));
  });

  it('caches separately per config key', async () => {
    let {filePath, options} = setup({a: {x: 1}, b: {y: 2}});
    let ha = await getConfigKeyContentHash(filePath, 'a', options);
    let hb = await getConfigKeyContentHash(filePath, 'b', options);
    assert.strictEqual(ha, hashObject({x: 1}));
    assert.strictEqual(hb, hashObject({y: 2}));
    assert.notStrictEqual(ha, hb);
  });
});
