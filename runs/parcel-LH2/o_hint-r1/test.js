import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  const sep = path.sep;
  const p = (...parts) => parts.join(sep);
  const root = sep; // e.g. "/" on posix

  it('returns the full directory when there is no glob', function () {
    const file = p('', 'a', 'b', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b', 'c'));
  });

  it('truncates the directory at a glob segment', function () {
    const file = p('', 'a', 'b', '*', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('truncates at a globstar segment', function () {
    const file = p('', 'a', 'b', '**', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('truncates at the first glob segment when there are several', function () {
    const file = p('', 'a', '*', 'b', '**', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a'));
  });

  it('truncates at a brace glob segment', function () {
    const file = p('', 'a', '{b,c}', 'd', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a'));
  });

  it('truncates at a character class glob segment', function () {
    const file = p('', 'a', 'b', '[cd]', 'e', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('does not treat a glob in the file name as part of the directory', function () {
    const file = p('', 'a', 'b', '*.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('works with relative paths containing a glob', function () {
    const file = p('a', 'b', '*', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('a', 'b'));
  });

  it('works with relative paths without a glob', function () {
    const file = p('a', 'b', 'file.js');
    assert.strictEqual(getRootDir([file]), p('a', 'b'));
  });

  it('applies glob truncation before computing the common root of multiple files', function () {
    const files = [
      p('', 'a', 'b', '*', 'c', 'x.js'),
      p('', 'a', 'b', 'd', 'e', 'y.js'),
    ];
    assert.strictEqual(getRootDir(files), p('', 'a', 'b'));
  });

  it('computes the common root of globbed files in different branches', function () {
    const files = [
      p('', 'a', 'b', '**', 'x.js'),
      p('', 'a', 'c', '*', 'y.js'),
    ];
    assert.strictEqual(getRootDir(files), p('', 'a'));
  });

  it('computes the common directory for non-glob files', function () {
    const files = [p('', 'a', 'b', 'c', 'x.js'), p('', 'a', 'b', 'd', 'y.js')];
    assert.strictEqual(getRootDir(files), p('', 'a', 'b'));
  });

  it('falls back to the filesystem root when files only share the root', function () {
    const files = [p('', 'a', 'x.js'), p('', 'b', 'y.js')];
    assert.strictEqual(getRootDir(files), root);
  });

  it('returns process.cwd() when no files are given', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
