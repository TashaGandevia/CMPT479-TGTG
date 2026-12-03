import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// Build a path using the platform separator, rooted at path.sep
function p(...parts) {
  return path.sep + parts.join(path.sep);
}

describe('findGlobRoot (via getRootDir)', () => {
  it('returns the directory unchanged when there is no glob', () => {
    assert.strictEqual(getRootDir([p('foo', 'bar', 'baz.js')]), p('foo', 'bar'));
  });

  it('ignores globs in the file name, since only the dir is inspected', () => {
    assert.strictEqual(getRootDir([p('foo', 'bar', '*.js')]), p('foo', 'bar'));
  });

  it('cuts the path at a glob in the last directory segment', () => {
    assert.strictEqual(
      getRootDir([p('foo', 'bar', '*', 'file.js')]),
      p('foo', 'bar'),
    );
  });

  it('cuts the path at a glob in a middle directory segment', () => {
    assert.strictEqual(
      getRootDir([p('foo', '*', 'bar', 'baz.js')]),
      p('foo'),
    );
  });

  it('cuts at the first glob segment when there are multiple globs', () => {
    assert.strictEqual(
      getRootDir([p('a', 'b', '*', 'c', '**', 'd', 'file.js')]),
      p('a', 'b'),
    );
  });

  it('treats a globstar segment as a glob', () => {
    assert.strictEqual(
      getRootDir([p('a', 'b', '**', 'file.js')]),
      p('a', 'b'),
    );
  });

  it('treats brace patterns as globs', () => {
    assert.strictEqual(
      getRootDir([p('foo', '{a,b}', 'c', 'file.js')]),
      p('foo'),
    );
  });

  it('applies glob root detection before computing the common root of several files', () => {
    assert.strictEqual(
      getRootDir([p('foo', 'bar', '**', '*.js'), p('foo', 'bar', 'baz', 'x.js')]),
      p('foo', 'bar'),
    );
  });

  it('computes the common root of several files after trimming globs', () => {
    assert.strictEqual(
      getRootDir([p('foo', 'bar', '*', 'a.js'), p('foo', 'baz', 'b.js')]),
      p('foo'),
    );
  });

  it('falls back to process.cwd() for an empty list', () => {
    assert.strictEqual(getRootDir([]), process.cwd());
  });
});
