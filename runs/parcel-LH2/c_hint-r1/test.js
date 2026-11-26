import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// findGlobRoot is private, so it is exercised through getRootDir with a single
// file (the result is then exactly the glob-root of the file's directory).
describe('findGlobRoot (via getRootDir)', function () {
  const isPosix = path.sep === '/';

  before(function () {
    if (!isPosix) {
      this.skip();
    }
  });

  it('returns the whole directory when there is no glob', function () {
    assert.strictEqual(getRootDir(['/a/b/c.js']), '/a/b');
  });

  it('returns the root directory for a file directly in the root', function () {
    assert.strictEqual(getRootDir(['/foo.js']), '/');
  });

  it('cuts the directory at a glob segment', function () {
    assert.strictEqual(getRootDir(['/a/b/*/c.js']), '/a/b');
  });

  it('cuts the directory at a globstar segment', function () {
    assert.strictEqual(getRootDir(['/a/b/**/c.js']), '/a/b');
  });

  it('cuts the directory at a brace pattern segment', function () {
    assert.strictEqual(getRootDir(['/a/{b,c}/d.js']), '/a');
  });

  it('uses the first (shallowest) glob segment when several are present', function () {
    assert.strictEqual(getRootDir(['/a/**/b/*/c.js']), '/a');
  });

  it('uses the first glob segment when globs are adjacent', function () {
    assert.strictEqual(getRootDir(['/a/b/*/**/c.js']), '/a/b');
  });

  it('ignores a glob in the file name since only the directory is examined', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('handles relative paths with globs', function () {
    assert.strictEqual(getRootDir(['src/**/x.js']), 'src');
  });

  it('handles relative paths without globs', function () {
    assert.strictEqual(getRootDir(['src/lib/x.js']), 'src/lib');
  });

  it('returns an empty string when the glob is the first segment after root', function () {
    assert.strictEqual(getRootDir(['/*/foo.js']), '');
  });

  it('applies the glob root before computing the common root of several files', function () {
    assert.strictEqual(
      getRootDir(['/a/b/*/c.js', '/a/b/d/e.js']),
      '/a/b',
    );
  });

  it('collapses to a shallower root when a glob appears early in one file', function () {
    assert.strictEqual(getRootDir(['/a/*/b.js', '/a/c/d.js']), '/a');
  });

  it('returns the filesystem root when files share no common directory', function () {
    assert.strictEqual(getRootDir(['/a/x.js', '/b/y.js']), '/');
  });

  it('returns process.cwd() when no files are given', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
