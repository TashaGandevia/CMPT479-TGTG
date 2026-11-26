import assert from 'assert';
import fs from 'fs';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
  prepareForSerialization,
} from '../packages/core/core/src/serializer.js';
import {Graph} from '@parcel/graph';

const packageJson = JSON.parse(
  fs.readFileSync(
    new URL('../packages/core/core/package.json', import.meta.url),
    'utf8',
  ),
);

describe('registerCoreWithSerializer', () => {
  it('registers core classes without throwing', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent: calling it again does not throw (no duplicate registration)', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph under the package-version-prefixed name', () => {
    registerCoreWithSerializer();
    const prepared = prepareForSerialization(new Graph());
    assert.strictEqual(prepared.$$type, packageJson.version + ':Graph');
  });

  it('allows registered classes to round-trip through serialization', () => {
    registerCoreWithSerializer();
    const graph = new Graph();
    const result = deserialize(serialize(graph));
    assert(result instanceof Graph);
  });
});
