import assert from 'assert';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';
import {Graph} from '@parcel/graph';

describe('registerCoreWithSerializer', () => {
  it('does not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and can be called multiple times without throwing', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('returns undefined', () => {
    assert.strictEqual(registerCoreWithSerializer(), undefined);
  });

  it('registers Graph so instances survive a serialize/deserialize round trip', () => {
    registerCoreWithSerializer();

    let graph = new Graph();
    let a = graph.addNode();
    let b = graph.addNode();
    graph.addEdge(a, b);

    let restored = deserialize(serialize(graph));

    assert.ok(restored instanceof Graph, 'restored value should be a Graph');
    assert.strictEqual(restored.getAllEdges().length, 1);
  });
});
