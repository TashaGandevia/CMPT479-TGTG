import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'xyz'}), 'string');
  });

  it('produces different ids for different bundles', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'a'}),
      getPackageRequestId({id: 'b'}),
    );
  });

  it('produces the same id for the same bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'same'}),
      getPackageRequestId({id: 'same', other: 'ignored'}),
    );
  });

  it('handles an empty bundle id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter the bundle id contents', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'with:colon and spaces'}),
      'package:with:colon and spaces',
    );
  });

  it('does not mutate the bundle', () => {
    const bundle = {id: 'immutable'};
    getPackageRequestId(bundle);
    assert.deepStrictEqual(bundle, {id: 'immutable'});
  });
});
