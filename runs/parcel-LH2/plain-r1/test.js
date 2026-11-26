import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// findGlobRoot is not exported, so it is tested through getRootDir.
// With a single file, getRootDir returns findGlobRoot(path.parse(file).dir).
describe('findGlobRoot (via getRootDir)', function () {
  const p = s => s.split('/').join(path.sep);

  it('returns the directory unchanged when it contains no glob', function () {
    assert.strictEqual(getRootDir([p('/a/b/c/file.js')]), p('/a/b/c'));
  });

  it('strips a trailing globstar directory', function () {
    assert.strictEqual(getRootDir([p('/a/b/**/file.js')]), p('/a/b'));
  });

  it('strips a trailing single-star directory', function () {
    assert.strictEqual(getRootDir([p('/a/b/*/file.js')]), p('/a/b'));
  });

  it('strips everything from the first glob segment onward', function () {
    assert.strictEqual(
      getRootDir([p('/a/*/b/**/c/file.js')]),
      p('/a'),
    );
  });

  it('uses the earliest glob segment when several are present', function () {
    assert.strictEqual(
      getRootDir([p('/a/b/c*/d/e*/f/file.js')]),
      p('/a/b'),
    );
  });

  it('treats brace patterns as globs', function () {
    assert.strictEqual(
      getRootDir([p('/a/{b,c}/d/file.js')]),
      p('/a'),
    );
  });

  it('treats bracket patterns as globs', function () {
    assert.strictEqual(
      getRootDir([p('/a/b/[cd]/e/file.js')]),
      p('/a/b'),
    );
  });

  it('does not consider the file name, only the directory', function () {
    assert.strictEqual(getRootDir([p('/a/b/*.js')]), p('/a/b'));
  });

  it('returns an empty string when the first segment of a relative dir is a glob', function () {
    assert.strictEqual(getRootDir([p('*/foo/file.js')]), '');
  });

  it('returns the empty root portion when the glob is right after the root', function () {
    assert.strictEqual(getRootDir([p('/*/a/file.js')]), '');
  });

  it('applies the glob root before computing the common directory', function () {
    assert.strictEqual(
      getRootDir([p('/a/b/**/x.js'), p('/a/b/c/y.js')]),
      p('/a/b'),
    );
  });

  it('computes the common root of globbed paths from different branches', function () {
    assert.strictEqual(
      getRootDir([p('/a/*/x.js'), p('/a/b/y.js')]),
      p('/a'),
    );
  });

  it('computes the common root of several globbed paths', function () {
    assert.strictEqual(
      getRootDir([p('/a/b/c/**/x.js'), p('/a/b/d/*/y.js')]),
      p('/a/b'),
    );
  });

  it('falls back to process.cwd() when no files are given', function () {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
