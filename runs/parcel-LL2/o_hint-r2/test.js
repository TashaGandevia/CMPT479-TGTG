import assert from 'assert';
import {Graph} from '@parcel/graph';
import {registerCoreWithSerializer} from '../packages/core/core/src/registerCoreWithSerializer.js';
import {registerSerializableClass} from '../packages/core/core/src/serializer.js';
import AssetGraph from '../packages/core/core/src/AssetGraph.js';
import BundleGraph from '../packages/core/core/src/BundleGraph.js';
import ParcelConfig from '../packages/core/core/src/ParcelConfig.js';
import {RequestGraph} from '../packages/core/core/src/RequestTracker.js';
import Config from '../packages/core/core/src/public/Config.js';

describe('registerCoreWithSerializer', () => {
  it('is a function', () => {
    assert.strictEqual(typeof registerCoreWithSerializer, 'function');
  });

  it('does not throw when called', () => {
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('is idempotent: calling it repeatedly does not throw', () => {
    registerCoreWithSerializer();
    assert.doesNotThrow(() => registerCoreWithSerializer());
    assert.doesNotThrow(() => registerCoreWithSerializer());
  });

  it('returns undefined', () => {
    assert.strictEqual(registerCoreWithSerializer(), undefined);
  });

  describe('registered classes', () => {
    before(() => {
      registerCoreWithSerializer();
    });

    const classes = {
      AssetGraph,
      Config,
      BundleGraph,
      Graph,
      ParcelConfig,
      RequestGraph,
    };

    for (let [name, ctor] of Object.entries(classes)) {
      it(`registers ${name} with the serializer`, () => {
        assert.ok(ctor, `${name} should be defined`);
        // The serializer refuses to register the same class twice, so a throw
        // here proves that the class was already registered.
        assert.throws(
          () => registerSerializableClass('some-other-name:' + name, ctor),
          /already registered/i,
        );
      });
    }
  });

  it('does not register unrelated classes', () => {
    registerCoreWithSerializer();
    class Unrelated {}
    assert.doesNotThrow(() =>
      registerSerializableClass('registerCoreTest:Unrelated', Unrelated),
    );
  });
});
