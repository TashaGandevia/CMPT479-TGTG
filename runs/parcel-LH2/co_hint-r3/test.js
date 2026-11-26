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

  it('ignores a glob that appears only in the file name', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('cuts the directory at a "*" segment', function () {
    assert.strictEqual(getRootDir(['/a/b/*/c/file.js']), '/a/b');
  });

  it('cuts the directory at a "**" segment', function () {
    assert.strictEqual(getRootDir(['/a/b/**/file.js']), '/a/b');
  });

  it('cuts the directory at a brace pattern segment', function () {
    assert.strictEqual(getRootDir(['/a/{b,c}/d/file.js']), '/a');
  });

  it('uses the first glob segment when there are several', function () {
    assert.strictEqual(getRootDir(['/a/*/b/*/file.js']), '/a');
  });

  it('works with relative paths', function () {
    assert.strictEqual(getRootDir(['a/b/*/c.js']), 'a/b');
  });

  it('returns an empty string when the first segment after root is a glob', function () {
    assert.strictEqual(getRootDir(['/*/file.js']), '');
  });

  it('applies the glob root before computing the common root of several files', function () {
    assert.strictEqual(
      getRootDir(['/a/b/*/x.js', '/a/b/c/y.js']),
      '/a/b',
    );
  });

  it('cuts the common root further when the glob appears earlier', function () {
    assert.strictEqual(
      getRootDir(['/a/b/c/x.js', '/a/*/c/y.js']),
      '/a',
    );
  });
});
