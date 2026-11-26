import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  serialize,
  deserialize,
} from '../packages/core/core/src/serializer.js';

const pkg = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '..', 'packages', 'core', 'core', 'package.json'),
    'utf8',
  ),
);

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('registers core classes without throwing', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent and can be called repeatedly', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers Graph under a version-prefixed name', () => {
    registerCoreWithSerializer();
    let buf = serialize(new Graph());
    let text = Buffer.from(buf).toString('latin1');
    assert(
      text.includes(pkg.version + ':Graph'),
      'serialized output should contain the versioned class name',
    );
  });

  it('allows Graph instances to round trip through the serializer', () => {
    registerCoreWithSerializer();
    let result = deserialize(serialize(new Graph()));
    assert(result instanceof Graph);
  });
});
