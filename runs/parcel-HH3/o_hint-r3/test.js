import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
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

  it('handles an empty bundle id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids containing special characters', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'foo:bar/baz qux'}),
      'package:foo:bar/baz qux',
    );
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('coerces a missing id to the string "undefined"', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });
});
