import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  before(function () {
    if (path.sep !== '/') {
      this.skip();
    }
  });

  it('returns the full directory when there is no glob', function () {
    assert.strictEqual(getRootDir(['/a/b/c/file.js']), '/a/b/c');
  });

  it('cuts the directory at a glob segment', function () {
    assert.strictEqual(getRootDir(['/a/b/*/file.js']), '/a/b');
  });

  it('cuts at a globstar segment', function () {
    assert.strictEqual(getRootDir(['/a/**/b/file.js']), '/a');
  });

  it('cuts at a brace glob segment', function () {
    assert.strictEqual(getRootDir(['/a/b/{c,d}/file.js']), '/a/b');
  });

  it('uses the first (leftmost) glob segment when there are several', function () {
    assert.strictEqual(getRootDir(['/a/*/b/**/c/file.js']), '/a');
    assert.strictEqual(getRootDir(['/a/b/c/*/d/*/file.js']), '/a/b/c');
  });

  it('does not consider a glob in the file name', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('returns an empty string when the first segment after root is a glob', function () {
    assert.strictEqual(getRootDir(['/*/file.js']), '');
  });

  it('returns an empty string when a relative path starts with a glob', function () {
    assert.strictEqual(getRootDir(['*/foo/file.js']), '');
  });

  it('returns an empty string for a bare relative file name', function () {
    assert.strictEqual(getRootDir(['file.js']), '');
  });

  it('handles a file directly in the root', function () {
    assert.strictEqual(getRootDir(['/file.js']), '/');
  });

  it('applies glob trimming to each file before computing the common root', function () {
    assert.strictEqual(
      getRootDir(['/a/b/*/x.js', '/a/b/c/y.js']),
      '/a/b',
    );
    assert.strictEqual(
      getRootDir(['/a/b/c/d/x.js', '/a/b/c/**/y.js']),
      '/a/b/c',
    );
  });

  it('falls back to the filesystem root when the glob root is above the only shared segment', function () {
    assert.strictEqual(getRootDir(['/a/b/x.js', '/c/*/y.js']), '/');
  });
});
