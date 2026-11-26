import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {
  registerSerializableClass,
  prepareForSerialization,
} from '../packages/core/core/src/serializer.js';
import {Graph} from '@parcel/graph';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import BundleGraph from '../packages/core/core/src/BundleGraph.js';
import ParcelConfig from '../packages/core/core/src/ParcelConfig.js';
import {RequestGraph} from '../packages/core/core/src/RequestTracker.js';
import Config from '../packages/core/core/src/public/Config.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const pkgVersion = JSON.parse(
  fs.readFileSync(
    path.join(__dirname, '../packages/core/core/package.json'),
    'utf8',
  ),
).version;

describe('registerCoreWithSerializer', () => {
  const classes = {
    AssetGraph,
    Config,
    BundleGraph,
    Graph,
    ParcelConfig,
    RequestGraph,
  };

  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('registers the core classes with the serializer', () => {
    registerCoreWithSerializer();

    // Registering an already registered class must fail, which shows that
    // every core class has been registered.
    for (let [name, ctor] of Object.entries(classes)) {
      assert.throws(
        () => registerSerializableClass('some-other-name:' + name, ctor),
        undefined,
        `${name} should already be registered`,
      );
    }
  });

  it('does not throw when called multiple times (idempotent)', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('does not register classes a second time on repeated calls', () => {
    registerCoreWithSerializer();
    // If the second call re-registered, it would throw because of duplicates.
    let result;
    assert.doesNotThrow(() => {
      result = registerCoreWithSerializer();
    });
    assert.strictEqual(result, undefined);
  });

  it('does not affect unrelated classes', () => {
    registerCoreWithSerializer();
    class Unrelated {}
    assert.doesNotThrow(() =>
      registerSerializableClass('unrelated-test:Unrelated', Unrelated),
    );
  });

  it('registers names prefixed with the package version', () => {
    registerCoreWithSerializer();
    let prepared = prepareForSerialization({
      value: new Graph(),
    });
    let serialized = JSON.stringify(prepared);
    assert(
      serialized.includes(pkgVersion + ':Graph'),
      'expected serialized output to contain ' + pkgVersion + ':Graph, got ' + serialized,
    );
  });
});
