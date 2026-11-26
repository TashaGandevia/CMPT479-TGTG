import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// Build a path using the platform separator, with a leading root.
const abs = (...segments) => path.sep + segments.join(path.sep);
const rel = (...segments) => segments.join(path.sep);

describe('findGlobRoot (via getRootDir)', () => {
  it('leaves a directory without glob characters unchanged', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'b', 'c', 'file.js')]),
      abs('a', 'b', 'c'),
    );
  });

  it('cuts the directory at a single * segment', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'b', '*', 'file.js')]),
      abs('a', 'b'),
    );
  });

  it('cuts the directory at a ** segment', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'b', '**', '*.js')]),
      abs('a', 'b'),
    );
  });

  it('ignores glob characters in the file name', () => {
    assert.strictEqual(getRootDir([abs('a', 'b', '*.js')]), abs('a', 'b'));
  });

  it('cuts at the first glob segment when there are several', () => {
    assert.strictEqual(
      getRootDir([abs('a', '*', 'b', '**', 'c', 'file.js')]),
      abs('a'),
    );
  });

  it('handles brace patterns', () => {
    assert.strictEqual(
      getRootDir([abs('a', '{b,c}', 'file.js')]),
      abs('a'),
    );
  });

  it('handles ? patterns', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'dir?', 'file.js')]),
      abs('a'),
    );
  });

  it('handles character class patterns', () => {
    assert.strictEqual(
      getRootDir([abs('a', '[bc]', 'file.js')]),
      abs('a'),
    );
  });

  it('handles a glob in a relative path', () => {
    assert.strictEqual(
      getRootDir([rel('src', '*', 'file.js')]),
      rel('src'),
    );
  });

  it('returns an empty string when the first relative segment is a glob', () => {
    assert.strictEqual(getRootDir([rel('*', 'file.js')]), '');
  });

  it('returns an empty string when the glob is directly under the root', () => {
    assert.strictEqual(getRootDir([abs('*', 'file.js')]), '');
  });

  it('uses the glob root when computing the common dir of several files', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'b', '*', 'x.js'), abs('a', 'b', 'c', 'y.js')]),
      abs('a', 'b'),
    );
  });

  it('computes the common dir of files with different globs', () => {
    assert.strictEqual(
      getRootDir([abs('a', 'b', '*', 'x.js'), abs('a', 'c', '**', 'y.js')]),
      abs('a'),
    );
  });

  it('falls back to the filesystem root when only the root is shared', () => {
    assert.strictEqual(
      getRootDir([abs('a', '*', 'x.js'), abs('b', 'y.js')]),
      path.parse(abs('a')).root,
    );
  });

  it('returns process.cwd() when there are no files', () => {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
