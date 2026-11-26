import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {serialize, deserialize} from '../packages/core/core/src/serializer.js';

const pkgPath = path.join(
  process.cwd(),
  'packages',
  'core',
  'core',
  'package.json',
);

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('does not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent: repeated calls do not throw (no duplicate registration)', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph so that instances survive a serialize/deserialize round trip', () => {
    registerCoreWithSerializer();
    let graph = new Graph();
    let a = graph.addNode('a');
    let b = graph.addNode('b');
    graph.addEdge(a, b);

    let restored = deserialize(serialize(graph));
    assert(restored instanceof Graph);
    assert.strictEqual(restored.nodes.length, graph.nodes.length);
  });

  it('registers classes under the "<package version>:<name>" key', () => {
    registerCoreWithSerializer();
    let version = JSON.parse(fs.readFileSync(pkgPath, 'utf8')).version;
    assert.strictEqual(typeof version, 'string');

    let buf = serialize(new Graph());
    let text = Buffer.from(buf).toString('latin1');
    assert(
      text.includes(version + ':Graph'),
      'serialized output should contain the registered name ' +
        version +
        ':Graph',
    );
  });
});
