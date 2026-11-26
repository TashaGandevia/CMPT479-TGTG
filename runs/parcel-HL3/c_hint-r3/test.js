import assert from 'assert';
import {validateConfig} from '../packages/transformers/image/src/validateConfig.js';

describe('validateConfig (image transformer)', () => {
  const filePath = '/project/.sharprc';

  function getError(fn) {
    try {
      fn();
    } catch (e) {
      return e;
    }
    return null;
  }

  it('does not throw for an empty config object', () => {
    assert.doesNotThrow(() => validateConfig({}, filePath));
  });

  it('returns undefined for a valid config', () => {
    assert.strictEqual(validateConfig({}, filePath), undefined);
  });

  it('throws when the config is not an object', () => {
    assert.throws(() => validateConfig('not-an-object', filePath));
  });

  it('throws when the config is an array', () => {
    assert.throws(() => validateConfig([], filePath));
  });

  it('throws when the config contains an unknown top-level property', () => {
    assert.throws(() =>
      validateConfig({thisIsNotAValidSharpOption: true}, filePath),
    );
  });

  it('reports the diagnostic with the expected message and origin', () => {
    let err = getError(() => validateConfig('nope', filePath));
    assert.ok(err, 'expected an error to be thrown');
    assert.ok(Array.isArray(err.diagnostics), 'error has diagnostics');
    assert.ok(err.diagnostics.length > 0);
    let diagnostic = err.diagnostics[0];
    assert.strictEqual(diagnostic.message, 'Invalid sharp config');
    assert.strictEqual(diagnostic.origin, '@parcel/transformer-image');
  });

  it('uses the same diagnostic for unknown properties', () => {
    let err = getError(() => validateConfig({bogusKey: 1}, filePath));
    assert.ok(err, 'expected an error to be thrown');
    assert.strictEqual(err.diagnostics[0].message, 'Invalid sharp config');
    assert.strictEqual(err.diagnostics[0].origin, '@parcel/transformer-image');
  });
});
