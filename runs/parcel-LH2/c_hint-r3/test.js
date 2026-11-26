import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  const isPosix = path.sep === '/';

  before(function () {
    if (!isPosix) {
      this.skip();
    }
  });

  it('returns the directory unchanged when there is no glob', function () {
    assert.strictEqual(getRootDir(['/a/b/c.js']), '/a/b');
  });

  it('strips the glob segment and everything after it', function () {
    assert.strictEqual(getRootDir(['/a/b/*/c.js']), '/a/b');
    assert.strictEqual(getRootDir(['/a/b/**/c/d.js']), '/a/b');
  });

  it('uses the first (leftmost) glob segment when there are several', function () {
    assert.strictEqual(getRootDir(['/a/*/b/**/c/d.js']), '/a');
  });

  it('ignores globs in the file name, only the directory is examined', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('handles brace globs in a directory segment', function () {
    assert.strictEqual(getRootDir(['/a/{b,c}/d.js']), '/a');
  });

  it('handles relative paths with a glob', function () {
    assert.strictEqual(getRootDir(['src/**/foo.js']), 'src');
  });

  it('returns an empty string when the glob is the first segment of a relative path', function () {
    assert.strictEqual(getRootDir(['**/foo.js']), '');
  });

  it('returns an empty string when the first segment after the root is a glob', function () {
    assert.strictEqual(getRootDir(['/*/foo/bar.js']), '');
  });

  it('applies the glob root before computing the common root of several files', function () {
    assert.strictEqual(getRootDir(['/a/b/*/x.js', '/a/c/y.js']), '/a');
    assert.strictEqual(getRootDir(['/a/b/**/x.js', '/a/b/c/y.js']), '/a/b');
  });

  it('falls back to process.cwd() when there are no files', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
