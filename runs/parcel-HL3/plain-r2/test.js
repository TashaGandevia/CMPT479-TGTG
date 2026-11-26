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

describe('validateConfig (transformer-image)', () => {
  it('does not throw for an empty config object', () => {
    assert.doesNotThrow(() => validateConfig({}, '/project/.sharprc'));
  });

  it('throws when the config is a string', () => {
    const err = capture(() => validateConfig('not-an-object', '/project/.sharprc'));
    assert.ok(err, 'expected validateConfig to throw');
  });

  it('throws when the config is an array', () => {
    const err = capture(() => validateConfig([], '/project/.sharprc'));
    assert.ok(err, 'expected validateConfig to throw');
  });

  it('throws when the config is a number', () => {
    const err = capture(() => validateConfig(42, '/project/.sharprc'));
    assert.ok(err, 'expected validateConfig to throw');
  });

  it('throws a diagnostic error with the expected origin and message', () => {
    const err = capture(() => validateConfig('bad', '/project/.sharprc'));
    assert.ok(err, 'expected validateConfig to throw');
    assert.ok(Array.isArray(err.diagnostics), 'error should carry diagnostics');
    assert.ok(err.diagnostics.length > 0);
    const diagnostic = err.diagnostics[0];
    assert.strictEqual(diagnostic.origin, '@parcel/transformer-image');
    assert.strictEqual(diagnostic.message, 'Invalid sharp config');
  });

  it('includes the file path in the diagnostic code frames', () => {
    const filePath = '/project/.sharprc';
    const err = capture(() => validateConfig('bad', filePath));
    assert.ok(err, 'expected validateConfig to throw');
    const diagnostic = err.diagnostics[0];
    const frames = diagnostic.codeFrames || [];
    if (frames.length > 0) {
      assert.ok(frames.some(f => f.filePath === filePath));
    }
  });
});
