import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

const p = s => s.split('/').join(path.sep);

describe('findGlobRoot (via getRootDir)', () => {
  it('leaves a directory without glob parts unchanged', () => {
    assert.strictEqual(getRootDir([p('/a/b/c/file.js')]), p('/a/b/c'));
  });

  it('does not treat a glob in the file name as part of the directory', () => {
    assert.strictEqual(getRootDir([p('/a/b/*.js')]), p('/a/b'));
  });

  it('cuts the directory at a single * segment', () => {
    assert.strictEqual(getRootDir([p('/a/b/*/c/file.js')]), p('/a/b'));
  });

  it('cuts the directory at a ** segment', () => {
    assert.strictEqual(getRootDir([p('/a/b/**/c/file.js')]), p('/a/b'));
  });

  it('cuts the directory at a brace glob segment', () => {
    assert.strictEqual(getRootDir([p('/a/b/{c,d}/e/file.js')]), p('/a/b'));
  });

  it('cuts at a segment that contains a glob character within a name', () => {
    assert.strictEqual(getRootDir([p('/a/foo*/b/file.js')]), p('/a'));
  });

  it('uses the earliest glob segment when there are several', () => {
    assert.strictEqual(getRootDir([p('/a/*/b/{c,d}/**/file.js')]), p('/a'));
    assert.strictEqual(getRootDir([p('/a/b/c/*/d/**/file.js')]), p('/a/b/c'));
  });

  it('works with relative paths', () => {
    assert.strictEqual(getRootDir([p('src/*/foo.js')]), 'src');
    assert.strictEqual(getRootDir([p('src/lib/**/foo.js')]), p('src/lib'));
  });

  it('returns an empty directory when the first segment of a relative path is a glob', () => {
    assert.strictEqual(getRootDir([p('*/foo/bar.js')]), '');
  });

  it('returns an empty string when the glob is the first segment after the root', () => {
    assert.strictEqual(getRootDir([p('/*/b/file.js')]), '');
  });

  it('applies the glob root before computing the common root of several files', () => {
    assert.strictEqual(
      getRootDir([p('/a/b/*/c.js'), p('/a/b/d/e.js')]),
      p('/a/b'),
    );
    assert.strictEqual(
      getRootDir([p('/a/b/**/x.js'), p('/a/c/y.js')]),
      p('/a'),
    );
  });

  it('ignores deeper non-glob directories after a glob when combining files', () => {
    assert.strictEqual(
      getRootDir([p('/a/b/**/deep/er/x.js'), p('/a/b/c/y.js')]),
      p('/a/b'),
    );
  });
});
