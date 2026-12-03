import assert from 'assert';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig', () => {
  it('does not throw for an empty config object', () => {
    assert.doesNotThrow(() => validateConfig({}, '/project/package.json'));
  });

  it('returns undefined for a valid config', () => {
    const result = validateConfig({}, '/project/package.json');
    assert.strictEqual(result, undefined);
  });

  it('throws for a config that is a string', () => {
    assert.throws(() => validateConfig('not an object', '/project/.sharprc'));
  });

  it('throws for a config that is a number', () => {
    assert.throws(() => validateConfig(42, '/project/.sharprc'));
  });

  it('throws a diagnostic with the expected message and origin', () => {
    let error;
    try {
      validateConfig('invalid', '/project/.sharprc');
    } catch (e) {
      error = e;
    }
    assert.ok(error, 'expected validateConfig to throw');
    assert.ok(Array.isArray(error.diagnostics), 'error should carry diagnostics');
    assert.ok(error.diagnostics.length > 0);
    assert.strictEqual(error.diagnostics[0].message, 'Invalid sharp config');
    assert.strictEqual(error.diagnostics[0].origin, '@parcel/transformer-image');
  });
});
