import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'xyz'}), 'string');
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids containing special characters', () => {
    const id = 'a:b/c d-é';
    assert.strictEqual(getPackageRequestId({id}), 'package:' + id);
  });

  it('returns different results for different bundle ids', () => {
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

  it('ignores other properties on the bundle', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'foo', type: 'js', name: 'bar'}),
      'package:foo',
    );
  });

  it('stringifies a non-string id via concatenation', () => {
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
