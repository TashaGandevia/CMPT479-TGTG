import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('is deterministic for the same bundle id', () => {
    const a = getPackageRequestId({id: 'same'});
    const b = getPackageRequestId({id: 'same'});
    assert.strictEqual(a, b);
  });

  it('returns different ids for different bundle ids', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'one'}),
      getPackageRequestId({id: 'two'}),
    );
  });

  it('ignores other bundle properties', () => {
    const id1 = getPackageRequestId({id: 'b1', type: 'js', name: 'a'});
    const id2 = getPackageRequestId({id: 'b1', type: 'css', name: 'b'});
    assert.strictEqual(id1, 'package:b1');
    assert.strictEqual(id2, 'package:b1');
  });

  it('handles an empty string id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids containing special characters or colons', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d'}),
      'package:a:b/c d',
    );
  });

  it('coerces a non-string id by string concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
    assert.strictEqual(getPackageRequestId({id: undefined}), 'package:undefined');
  });

  it('throws when the bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });
});
