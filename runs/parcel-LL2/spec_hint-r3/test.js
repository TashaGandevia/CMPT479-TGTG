import assert from 'assert';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  registerSerializableClass,
  prepareForSerialization,
  restoreDeserializedObject,
} from '../packages/core/core/src/serializer.js';
import packageJson from '../packages/core/core/package.json';

describe('registerCoreWithSerializer', () => {
  it('should not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('should be idempotent when called multiple times', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('should have a string package version', () => {
    assert.strictEqual(typeof packageJson.version, 'string');
  });

  it('should register Graph so it can be round-tripped by the serializer', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let restored = restoreDeserializedObject(prepareForSerialization(graph));
    assert(restored instanceof Graph);
  });

  it('should have registered classes so that re-registering them fails', () => {
    registerCoreWithSerializer();
    assert.throws(() =>
      registerSerializableClass(packageJson.version + ':Graph', Graph),
    );
  });
});
