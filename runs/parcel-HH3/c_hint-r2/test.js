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
      getPackageRequestId({id: 'same'}),
    );
  });

  it('ignores other bundle properties', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'foo', type: 'js', name: 'bar'}),
      'package:foo',
    );
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids that contain special characters', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d'}),
      'package:a:b/c d',
    );
  });

  it('coerces non-string ids to strings', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('throws when the bundle is undefined', () => {
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });

  it('throws when the bundle is null', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
  });

  it('uses "undefined" when the bundle has no id', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });
});
