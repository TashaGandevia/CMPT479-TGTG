import assert from 'assert';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  prepareForSerialization,
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';
import packageJson from '../packages/core/core/package.json';

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('does not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('can be called multiple times without throwing (idempotent)', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph under the package version prefixed name', () => {
    registerCoreWithSerializer();
    let prepared = prepareForSerialization(new Graph());
    assert.strictEqual(prepared.$$type, packageJson.version + ':Graph');
  });

  it('allows a registered Graph to round trip through the serializer', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
  });
});
