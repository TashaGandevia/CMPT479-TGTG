import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
  prepareForSerialization,
} from '../packages/core/core/src/serializer';
import {Graph} from '@parcel/graph';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const version = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../packages/core/core/package.json'),
    'utf8',
  ),
).version;

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('registers core classes without throwing', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent: calling again does not throw (no duplicate registration)', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('makes registered classes serializable under a versioned name', () => {
    registerCoreWithSerializer();
    const graph = new Graph();
    const prepared = prepareForSerialization(graph);
    assert.ok(
      JSON.stringify(prepared).includes(version + ':Graph'),
      'expected prepared output to reference ' + version + ':Graph',
    );
  });

  it('allows a registered class instance to round trip through the serializer', () => {
    registerCoreWithSerializer();
    const graph = new Graph();
    const result = deserialize(serialize(graph));
    assert.ok(result instanceof Graph);
  });
});
