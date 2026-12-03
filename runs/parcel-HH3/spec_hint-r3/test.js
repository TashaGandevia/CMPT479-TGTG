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
    assert.strictEqual(
      getPackageRequestId({id: 'foo', type: 'js', name: 'bar'}),
      'package:foo',
    );
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('coerces non-string ids to strings via concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('yields "package:undefined" when id is missing', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });

  it('throws when bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });
});
