import assert from 'assert';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import * as serializer from '../packages/core/core/src/serializer';
import {Graph} from '@parcel/graph';
import AssetGraph from '../packages/core/core/src/AssetGraph';
import BundleGraph from '../packages/core/core/src/BundleGraph';
import ParcelConfig from '../packages/core/core/src/ParcelConfig';
import {RequestGraph} from '../packages/core/core/src/RequestTracker';
import Config from '../packages/core/core/src/public/Config';

const __dirname_ = path.dirname(fileURLToPath(import.meta.url));
const version = JSON.parse(
  fs.readFileSync(
    path.join(__dirname_, '../packages/core/core/package.json'),
    'utf8',
  ),
).version;

const classes = {
  AssetGraph,
  Config,
  BundleGraph,
  Graph,
  ParcelConfig,
  RequestGraph,
};

describe('registerCoreWithSerializer', function () {
  it('registers all core classes with the serializer', function () {
    registerCoreWithSerializer();

    for (let [name, ctor] of Object.entries(classes)) {
      assert.throws(
        () => serializer.registerSerializableClass('__test__' + name, ctor),
        `${name} should already be registered`,
      );
    }
  });

  it('does not throw when called multiple times', function () {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('registers each class under "<version>:<name>"', function () {
    registerCoreWithSerializer();

    for (let [name, ctor] of Object.entries(classes)) {
      let expectedName = version + ':' + name;

      // Unregistering with the expected name only works if it was registered so.
      serializer.unregisterSerializableClass(expectedName, ctor);

      // Now the constructor must be free to register again.
      assert.doesNotThrow(
        () => serializer.registerSerializableClass(expectedName, ctor),
        `${name} should have been registered as ${expectedName}`,
      );
    }
  });
});
