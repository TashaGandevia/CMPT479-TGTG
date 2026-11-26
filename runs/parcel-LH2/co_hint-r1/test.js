import assert from 'assert';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  it('keeps the whole directory when there is no glob', function () {
    assert.strictEqual(getRootDir(['/a/b/c/file.js']), '/a/b/c');
  });

  it('does not treat a glob in the file name as part of the directory', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('cuts the directory at a single-star glob segment', function () {
    assert.strictEqual(getRootDir(['/a/b/*/file.js']), '/a/b');
  });

  it('cuts the directory at a globstar segment', function () {
    assert.strictEqual(getRootDir(['/a/**/b/file.js']), '/a');
  });

  it('cuts the directory at a brace pattern segment', function () {
    assert.strictEqual(getRootDir(['/a/{b,c}/d.js']), '/a');
  });

  it('cuts at the first glob segment when there are several', function () {
    assert.strictEqual(getRootDir(['/a/*/b/{c,d}/x.js']), '/a');
  });

  it('works with relative paths', function () {
    assert.strictEqual(getRootDir(['src/*/file.js']), 'src');
    assert.strictEqual(getRootDir(['src/**/*.js']), 'src');
  });

  it('returns an empty directory when the first segment after root is a glob', function () {
    assert.strictEqual(getRootDir(['/*/file.js']), '');
  });

  it('uses the glob root when computing the common root of several files', function () {
    assert.strictEqual(
      getRootDir(['/a/b/*/x.js', '/a/b/c/y.js']),
      '/a/b',
    );
    assert.strictEqual(getRootDir(['/a/*/c.js', '/a/b/d.js']), '/a');
  });

  it('falls back to process.cwd() when there are no files', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
