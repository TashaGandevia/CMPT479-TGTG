import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

describe('findGlobRoot (via getRootDir)', function () {
  const sep = path.sep;
  const p = (...parts) => parts.join(sep);

  it('returns the directory unchanged when there is no glob', function () {
    const file = p('', 'a', 'b', 'c.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('cuts the directory at a glob segment', function () {
    const file = p('', 'a', 'b', '*', 'c.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('cuts at a globstar segment', function () {
    const file = p('', 'a', 'b', '**', 'c.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('cuts at the first glob segment when there are multiple', function () {
    const file = p('', 'a', '*', 'b', '**', 'c.js');
    assert.strictEqual(getRootDir([file]), p('', 'a'));
  });

  it('cuts at a brace glob segment', function () {
    const file = p('', 'a', '{b,c}', 'd.js');
    assert.strictEqual(getRootDir([file]), p('', 'a'));
  });

  it('ignores globs in the file name (only the dir is examined)', function () {
    const file = p('', 'a', 'b', '*.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('works with relative paths containing a glob', function () {
    const file = p('a', '*', 'b.js');
    assert.strictEqual(getRootDir([file]), 'a');
  });

  it('returns an empty string when the first segment of a relative dir is a glob', function () {
    const file = p('*', 'b.js');
    assert.strictEqual(getRootDir([file]), '');
  });

  it('returns an empty string when the glob directly follows the root', function () {
    const file = p('', '*', 'foo.js');
    assert.strictEqual(getRootDir([file]), '');
  });

  it('uses the glob-free prefix when computing the common root of several files', function () {
    const files = [p('', 'a', 'b', '*', 'x.js'), p('', 'a', 'b', 'c', 'y.js')];
    assert.strictEqual(getRootDir(files), p('', 'a', 'b'));
  });

  it('finds a common root when both files contain globs at different depths', function () {
    const files = [p('', 'a', 'b', '**', 'x.js'), p('', 'a', 'c', '*', 'y.js')];
    assert.strictEqual(getRootDir(files), p('', 'a'));
  });
});
