import assert from 'assert';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  registerSerializableClass,
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer';
import AssetGraph from '../packages/core/core/src/AssetGraph';
import BundleGraph from '../packages/core/core/src/BundleGraph';
import ParcelConfig from '../packages/core/core/src/ParcelConfig';
import {RequestGraph} from '../packages/core/core/src/RequestTracker';
import Config from '../packages/core/core/src/public/Config';

describe('registerCoreWithSerializer', () => {
  it('does not throw when called for the first time', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and can be called repeatedly without throwing', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers the core classes so they cannot be registered again', () => {
    registerCoreWithSerializer();
    for (let ctor of [
      AssetGraph,
      Config,
      BundleGraph,
      Graph,
      ParcelConfig,
      RequestGraph,
    ]) {
      assert.throws(() =>
        registerSerializableClass('some-other-name:' + ctor.name, ctor),
      );
    }
  });

  it('allows a registered class (Graph) to round trip through the serializer', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let nodeId = graph.addNode('hello');
    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
    assert.strictEqual(result.getNode(nodeId), 'hello');
  });
});
