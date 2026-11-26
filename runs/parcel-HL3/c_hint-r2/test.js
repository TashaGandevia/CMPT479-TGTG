import assert from 'assert';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

function capture(fn) {
  try {
    fn();
  } catch (e) {
    return e;
  }
  return null;
}

describe('validateConfig (image transformer)', () => {
  const filePath = '/project/.sharprc';

  it('does not throw for an empty config object', () => {
    assert.doesNotThrow(() => validateConfig({}, filePath));
  });

  it('returns undefined for a valid config', () => {
    assert.strictEqual(validateConfig({}, filePath), undefined);
  });

  it('throws when a known option has an invalid type', () => {
    const err = capture(() => validateConfig({webp: 'not-an-object'}, filePath));
    assert.ok(err, 'expected validateConfig to throw');
  });

  it('throws when the config contains an unknown top-level key', () => {
    const err = capture(() =>
      validateConfig({definitelyNotASharpOption: 1}, filePath),
    );
    assert.ok(err, 'expected validateConfig to throw');
  });

  it('throws a diagnostic error with the transformer origin and message', () => {
    const err = capture(() => validateConfig({webp: 'bad'}, filePath));
    assert.ok(err, 'expected validateConfig to throw');
    assert.ok(Array.isArray(err.diagnostics), 'error should carry diagnostics');
    assert.ok(err.diagnostics.length > 0);
    const diag = err.diagnostics[0];
    assert.strictEqual(diag.origin, '@parcel/transformer-image');
    assert.strictEqual(diag.message, 'Invalid sharp config');
  });
});
