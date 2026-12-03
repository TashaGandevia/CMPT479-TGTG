import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'abc123'}), 'string');
  });

  it('only uses the bundle id, ignoring other properties', () => {
    const a = getPackageRequestId({id: 'same', name: 'a.js', type: 'js'});
    const b = getPackageRequestId({id: 'same', name: 'b.css', type: 'css'});
    assert.strictEqual(a, 'package:same');
    assert.strictEqual(a, b);
  });

  it('returns different ids for different bundle ids', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'one'}),
      getPackageRequestId({id: 'two'}),
    );
  });

  it('is deterministic for the same input', () => {
    const bundle = {id: 'deterministic'};
    assert.strictEqual(
      getPackageRequestId(bundle),
      getPackageRequestId(bundle),
    );
  });

  it('handles an empty id string', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('preserves special characters in the id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a/b:c d-é'}),
      'package:a/b:c d-é',
    );
  });

  it('coerces non-string ids via string concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('throws when bundle is null or undefined', () => {
    assert.throws(() => getPackageRequestId(null), TypeError);
    assert.throws(() => getPackageRequestId(undefined), TypeError);
  });

  it('yields "package:undefined" when the bundle has no id', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });
});
