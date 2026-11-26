import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('returns distinct ids for bundles with distinct ids', () => {
    const a = getPackageRequestId({id: 'a'});
    const b = getPackageRequestId({id: 'b'});
    assert.notStrictEqual(a, b);
  });

  it('returns the same id for bundles with the same id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'same'}),
      getPackageRequestId({id: 'same', other: 'ignored'}),
    );
  });

  it('handles an empty bundle id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('preserves special characters in the bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d.js'}),
      'package:a:b/c d.js',
    );
  });

  it('does not mutate the bundle', () => {
    const bundle = {id: 'immutable'};
    getPackageRequestId(bundle);
    assert.deepStrictEqual(bundle, {id: 'immutable'});
  });

  it('coerces a missing id to the string "undefined"', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });

  it('throws when the bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });
});
