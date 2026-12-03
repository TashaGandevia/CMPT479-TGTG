import assert from 'assert';
import path from 'path';
import getRootDir from '../packages/core/utils/src/getRootDir.js';

// Build a path string using the platform separator.
const p = (...parts) => parts.join(path.sep);

describe('findGlobRoot (via getRootDir)', () => {
  it('leaves a directory without glob parts unchanged', () => {
    const dir = p('', 'a', 'b', 'c');
    assert.strictEqual(getRootDir([p(dir, 'file.js')]), dir);
  });

  it('strips everything from the first glob segment onwards', () => {
    const file = p('', 'a', 'b', '*', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('handles a globstar segment', () => {
    const file = p('', 'a', 'b', '**', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('uses the earliest glob segment when there are several', () => {
    const file = p('', 'a', '*', 'b', '**', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a'));
  });

  it('treats brace patterns as globs', () => {
    const file = p('', 'a', 'b', '{x,y}', 'c', 'file.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('does not consider a glob in the file name, only in the directory', () => {
    const file = p('', 'a', 'b', '*.js');
    assert.strictEqual(getRootDir([file]), p('', 'a', 'b'));
  });

  it('works with relative paths containing a glob', () => {
    const file = p('src', '**', '*.js');
    assert.strictEqual(getRootDir([file]), 'src');
  });

  it('returns an empty string when the first relative segment is a glob', () => {
    const file = p('**', '*.js');
    assert.strictEqual(getRootDir([file]), '');
  });

  it('applies glob root detection to each file before computing the common root', () => {
    const files = [
      p('', 'a', 'b', '*', 'c', 'file.js'),
      p('', 'a', 'b', 'd', 'g.js'),
    ];
    assert.strictEqual(getRootDir(files), p('', 'a', 'b'));
  });

  it('computes a shorter common root when a glob appears earlier in one file', () => {
    const files = [
      p('', 'a', '*', 'c', 'file.js'),
      p('', 'a', 'b', 'd', 'g.js'),
    ];
    assert.strictEqual(getRootDir(files), p('', 'a'));
  });
});
