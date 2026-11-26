import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('returns different ids for different bundles', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'a'}),
      getPackageRequestId({id: 'b'}),
    );
  });

  it('returns the same id for the same bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'same'}),
      getPackageRequestId({id: 'same'}),
    );
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids containing special characters', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d'}),
      'package:a:b/c d',
    );
  });

  it('ignores other bundle properties', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'id1', type: 'js', name: 'foo'}),
      'package:id1',
    );
  });

  it('does not mutate the bundle', () => {
    const bundle = {id: 'keep'};
    getPackageRequestId(bundle);
    assert.deepStrictEqual(bundle, {id: 'keep'});
  });

  it('stringifies non-string ids via concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });
});
