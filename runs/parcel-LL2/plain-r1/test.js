import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  prepareForSerialization,
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const packageVersion = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../packages/core/core/package.json'),
    'utf8',
  ),
).version;

describe('registerCoreWithSerializer', () => {
  it('registers core classes without throwing', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and does not throw when called repeatedly', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph under the versioned name', () => {
    registerCoreWithSerializer();
    let prepared = prepareForSerialization(new Graph());
    assert.strictEqual(prepared.$$type, packageVersion + ':Graph');
  });

  it('allows a registered Graph to round-trip through serialization', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let restored = deserialize(serialize(graph));
    assert(restored instanceof Graph);
  });
});
