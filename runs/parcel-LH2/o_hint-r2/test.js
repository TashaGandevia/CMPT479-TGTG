import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// findGlobRoot is not exported, so it is tested through getRootDir with a
// single file. With one file, getRootDir returns findGlobRoot(dirname(file)).
describe('findGlobRoot (via getRootDir)', function () {
  const sep = path.sep;
  const p = (...parts) => parts.join(sep);

  it('returns the full directory when there is no glob', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', 'b', 'c', 'file.js')]),
      p('', 'a', 'b', 'c'),
    );
  });

  it('does not treat a glob in the file name as part of the directory', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', 'b', '*.js')]),
      p('', 'a', 'b'),
    );
  });

  it('cuts the directory at the first glob segment (*)', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', 'b', '*', 'c', 'file.js')]),
      p('', 'a', 'b'),
    );
  });

  it('cuts the directory at a globstar (**) segment', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', 'b', '**', 'c', 'file.js')]),
      p('', 'a', 'b'),
    );
  });

  it('cuts at the earliest glob segment when several are present', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', '*', 'b', '**', 'c', 'file.js')]),
      p('', 'a'),
    );
  });

  it('cuts at the earliest glob when a later glob is also present (reverse order)', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', 'b', 'c', '*', 'd', '{x,y}', 'file.js')]),
      p('', 'a', 'b', 'c'),
    );
  });

  it('handles brace patterns as glob segments', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', '{b,c}', 'd', 'file.js')]),
      p('', 'a'),
    );
  });

  it('handles relative paths with a glob segment', function () {
    assert.strictEqual(getRootDir([p('src', '*', 'file.js')]), 'src');
    assert.strictEqual(getRootDir([p('src', '**', 'file.js')]), 'src');
  });

  it('returns an empty string when the first segment of a relative dir is a glob', function () {
    assert.strictEqual(getRootDir([p('*', 'foo', 'file.js')]), '');
  });

  it('returns an empty string when the glob directly follows the root', function () {
    assert.strictEqual(getRootDir([p('', '*', 'foo', 'file.js')]), '');
  });

  it('uses the glob-trimmed directory when computing a common root of multiple files', function () {
    assert.strictEqual(
      getRootDir([
        p('', 'a', 'b', '*', 'x.js'),
        p('', 'a', 'c', 'y.js'),
      ]),
      p('', 'a'),
    );
  });

  it('computes the same root for two files sharing a glob-trimmed directory', function () {
    assert.strictEqual(
      getRootDir([p('', 'a', '*', 'x.js'), p('', 'a', '*', 'y.js')]),
      p('', 'a'),
    );
  });

  it('keeps a deeper common root when globs appear only below it', function () {
    assert.strictEqual(
      getRootDir([
        p('', 'a', 'b', 'c', '**', 'x.js'),
        p('', 'a', 'b', 'c', 'd', 'y.js'),
      ]),
      p('', 'a', 'b', 'c'),
    );
  });
});
