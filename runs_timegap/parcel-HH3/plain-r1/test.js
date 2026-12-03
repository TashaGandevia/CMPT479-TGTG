import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns different ids for different bundles', () => {
    const a = getPackageRequestId({id: 'bundleA'});
    const b = getPackageRequestId({id: 'bundleB'});
    assert.notStrictEqual(a, b);
  });

  it('returns the same id for the same bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'same'}),
      getPackageRequestId({id: 'same'}),
    );
  });

  it('ignores other bundle properties', () => {
    const id = getPackageRequestId({id: 'xyz', type: 'js', name: 'foo.js'});
    assert.strictEqual(id, 'package:xyz');
  });

  it('handles an empty bundle id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: '1'}), 'string');
  });

  it('coerces a non-string id by concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('preserves special characters in the id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d'}),
      'package:a:b/c d',
    );
  });
});
