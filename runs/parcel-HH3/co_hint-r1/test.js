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

  it('produces different ids for different bundle ids', () => {
    assert.notStrictEqual(
      getPackageRequestId({id: 'one'}),
      getPackageRequestId({id: 'two'}),
    );
  });

  it('handles an empty id', () => {
    assert.strictEqual(getPackageRequestId({id: ''}), 'package:');
  });

  it('does not alter ids containing special characters or colons', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'a:b/c d?e'}),
      'package:a:b/c d?e',
    );
  });

  it('ignores other bundle properties', () => {
    assert.strictEqual(
      getPackageRequestId({id: 'id1', type: 'js', name: 'foo'}),
      'package:id1',
    );
  });

  it('does not mutate the bundle', () => {
    const bundle = {id: 'immutable'};
    getPackageRequestId(bundle);
    assert.deepStrictEqual(bundle, {id: 'immutable'});
  });
});
