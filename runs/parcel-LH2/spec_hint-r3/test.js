import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  const sep = path.sep;
  const j = (...parts) => parts.join(sep);

  it('returns the whole directory when there is no glob', function () {
    let file = j('', 'foo', 'bar', 'baz.js');
    assert.strictEqual(getRootDir([file]), j('', 'foo', 'bar'));
  });

  it('cuts the directory at a glob segment', function () {
    let file = j('', 'foo', '*', 'bar', 'baz.js');
    assert.strictEqual(getRootDir([file]), j('', 'foo'));
  });

  it('cuts the directory at a globstar segment', function () {
    let file = j('', 'foo', 'bar', '**', '*.js');
    assert.strictEqual(getRootDir([file]), j('', 'foo', 'bar'));
  });

  it('ignores a glob in the file name only', function () {
    let file = j('', 'foo', 'bar', '*.js');
    assert.strictEqual(getRootDir([file]), j('', 'foo', 'bar'));
  });

  it('uses the first glob segment when there are several', function () {
    let file = j('', 'a', '{b,c}', 'd', '*', 'e', 'f.js');
    assert.strictEqual(getRootDir([file]), j('', 'a'));
  });

  it('handles relative paths without globs', function () {
    let file = j('foo', 'bar', 'baz.js');
    assert.strictEqual(getRootDir([file]), j('foo', 'bar'));
  });

  it('handles relative paths with a glob', function () {
    let file = j('foo', '*', 'x.js');
    assert.strictEqual(getRootDir([file]), 'foo');
  });

  it('returns an empty string when the first segment is a glob', function () {
    assert.strictEqual(getRootDir([j('*', 'x.js')]), '');
  });

  it('returns an empty string for a bare file name', function () {
    assert.strictEqual(getRootDir(['file.js']), '');
  });

  it('applies the glob root before computing the common root of several files', function () {
    let files = [
      j('', 'foo', 'bar', '*', 'a.js'),
      j('', 'foo', 'baz', 'b.js'),
    ];
    assert.strictEqual(getRootDir(files), j('', 'foo'));
  });

  it('computes a shared root from glob roots of several files', function () {
    let files = [
      j('', 'foo', 'bar', '**', '*.js'),
      j('', 'foo', 'bar', 'x', 'y.js'),
    ];
    assert.strictEqual(getRootDir(files), j('', 'foo', 'bar'));
  });

  it('returns process.cwd() when no files are given', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
