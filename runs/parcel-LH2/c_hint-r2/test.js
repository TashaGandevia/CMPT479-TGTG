import assert from 'assert';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// These tests exercise the (non-exported) findGlobRoot helper through getRootDir.
// They use posix-style paths, so they only run where path.sep is '/'.
describe('findGlobRoot (via getRootDir)', function () {
  before(function () {
    if (process.platform === 'win32') {
      this.skip();
    }
  });

  it('keeps the directory unchanged when there is no glob', function () {
    assert.strictEqual(getRootDir(['/a/b/c/file.js']), '/a/b/c');
  });

  it('does not treat a glob in the file name as part of the directory', function () {
    assert.strictEqual(getRootDir(['/a/b/*.js']), '/a/b');
  });

  it('cuts the directory at a "*" segment', function () {
    assert.strictEqual(getRootDir(['/a/b/*/c/file.js']), '/a/b');
  });

  it('cuts the directory at a "**" segment', function () {
    assert.strictEqual(getRootDir(['/a/b/**/c/file.js']), '/a/b');
  });

  it('cuts the directory at a brace pattern segment', function () {
    assert.strictEqual(getRootDir(['/a/b/{c,d}/e/file.js']), '/a/b');
  });

  it('cuts at the first (shallowest) glob segment when several exist', function () {
    assert.strictEqual(getRootDir(['/a/**/b/{c,d}/*/file.js']), '/a');
  });

  it('works with relative paths', function () {
    assert.strictEqual(getRootDir(['src/lib/*/file.js']), 'src/lib');
  });

  it('returns an empty directory when the glob is the first segment after the root', function () {
    assert.strictEqual(getRootDir(['/*/a/file.js']), '');
  });

  it('applies the glob root before computing the common root of several files', function () {
    assert.strictEqual(
      getRootDir(['/a/b/*/c/x.js', '/a/b/d/y.js']),
      '/a/b',
    );
  });

  it('uses the shallower glob root when the files differ', function () {
    assert.strictEqual(getRootDir(['/a/b/c/x.js', '/a/*/c/y.js']), '/a');
  });

  it('returns process.cwd() when no files are given', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
