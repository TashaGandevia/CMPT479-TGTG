import assert from 'assert';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';
import {Graph} from '@parcel/graph';

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('does not throw when called the first time', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and can be called multiple times without throwing', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => {
      registerCoreWithSerializer();
      registerCoreWithSerializer();
    });
  });

  it('returns undefined', () => {
    assert.strictEqual(registerCoreWithSerializer(), undefined);
  });

  it('registers Graph so that instances survive a serialize/deserialize round trip', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let nodeId = graph.addNode('hello');
    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
    assert.strictEqual(result.getNode(nodeId), 'hello');
  });
});
