import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {serialize, deserialize} from '../packages/core/core/src/serializer.js';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const packageVersion = JSON.parse(
  fs.readFileSync(
    path.join(dirname, '../packages/core/core/package.json'),
    'utf8',
  ),
).version;

describe('registerCoreWithSerializer', () => {
  it('does not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and can be called multiple times', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph so instances survive a serialize/deserialize round trip', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
  });

  it('registers classes under "<package version>:<name>"', () => {
    registerCoreWithSerializer();
    let serialized = serialize(new Graph());
    let text = Buffer.from(serialized).toString('latin1');
    assert(
      text.includes(packageVersion + ':Graph'),
      'serialized output should contain the versioned class name',
    );
  });
});
