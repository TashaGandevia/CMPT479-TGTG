import assert from 'assert';
import {getPackageRequestId} from '../packages/core/core/src/requests/PackageRequest.js';

describe('getPackageRequestId', () => {
  it('prefixes the bundle id with "package:"', () => {
    assert.strictEqual(getPackageRequestId({id: 'abc123'}), 'package:abc123');
  });

  it('returns a string', () => {
    assert.strictEqual(typeof getPackageRequestId({id: 'x'}), 'string');
  });

  it('handles an empty bundle id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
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

  it('preserves special characters in the bundle id', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a/b:c d-é'}),
      'package:a/b:c d-é',
    );
  });

  it('only uses the id property of the bundle', () => {
    const bundle = {id: 'id1', type: 'js', name: 'foo.js'};
    assert.strictEqual(getPackageRequestId(bundle), 'package:id1');
  });

  it('coerces a non-string id via string concatenation', () => {
    assert.strictEqual(getPackageRequestId({id: 42}), 'package:42');
  });

  it('yields "package:undefined" when id is missing', () => {
    assert.strictEqual(getPackageRequestId({}), 'package:undefined');
  });
});
