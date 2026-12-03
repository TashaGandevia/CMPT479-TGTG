import assert from 'assert';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';

describe('registerCoreWithSerializer', () => {
  it('is a function that returns undefined', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
    assert.strictEqual(registerCoreWithSerializer(), undefined);
  });

  it('registers Graph so that it round-trips through the serializer', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let a = graph.addNode('a');
    let b = graph.addNode('b');
    graph.addEdge(a, b);

    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
    assert.strictEqual(result.getNodeIdByContentKey === undefined, graph.getNodeIdByContentKey === undefined);
    assert.strictEqual(result.nodes.length, graph.nodes.length);
  });

  it('can be called multiple times without throwing', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => {
      registerCoreWithSerializer();
      registerCoreWithSerializer();
    });
  });

  it('keeps registrations working after repeated calls', () => {
    registerCoreWithSerializer();
    registerCoreWithSerializer();
    let graph = new Graph();
    graph.addNode('x');
    let result = deserialize(serialize(graph));
    assert(result instanceof Graph);
  });
});
