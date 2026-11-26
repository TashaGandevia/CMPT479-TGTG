import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'xyz'}), 'string');
  });

  it('returns different ids for different bundles', () => {
    const a = getPackageRequestId({id: 'a'});
    const b = getPackageRequestId({id: 'b'});
    assert.notStrictEqual(a, b);
  });

  it('returns the same id for the same bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'same'}),
      getPackageRequestId({id: 'same'}),
    );
  });

  it('ignores other properties on the bundle', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'foo', type: 'js', name: 'bar'}),
      'package:foo',
    );
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('preserves special characters in the id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a/b:c d'}),
      'package:a/b:c d',
    );
  });

  it('coerces a non-string id to a string', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('yields "package:undefined" when id is missing', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });

  it('throws when the bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });
});
