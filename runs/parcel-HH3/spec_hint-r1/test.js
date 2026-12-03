import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('works with an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('produces different results for different bundle ids', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'a'}),
      getPackageRequestId({id: 'b'}),
    );
  });

  it('is deterministic for the same bundle id', () => {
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

  it('preserves special characters in the id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d'}),
      'package:a:b/c d',
    );
  });

  it('coerces a non-string id to a string', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('stringifies an undefined id', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });

  it('throws when bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });
});
