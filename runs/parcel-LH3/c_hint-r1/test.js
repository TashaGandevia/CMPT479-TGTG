import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Builds an in-memory fake FileSystem from a tree description.
// Tree values: array => directory with those children, string => file,
// 'other' => something that is neither a file nor a directory.
function createFs(tree) {
  const entries = new Map();
  for (const [p, v] of Object.entries(tree)) {
    entries.set(path.normalize(p), v);
  }
  const fs = {
    readdir: sinon.spy(async dir => {
      const v = entries.get(path.normalize(dir));
      if (!Array.isArray(v)) {
        throw new Error('ENOTDIR ' + dir);
      }
      return v.slice();
    }),
    stat: sinon.spy(async p => {
      const v = entries.get(path.normalize(p));
      if (v === undefined) {
        throw new Error('ENOENT ' + p);
      }
      return {
        isDirectory: () => Array.isArray(v),
        isFile: () => v === 'file',
      };
    }),
    // Used by resolveConfig to find package.json: there is none, so the
    // project root is used as the package root.
    findAncestorFile: sinon.spy(async () => null),
    findFirstFile: sinon.spy(async () => null),
    exists: sinon.spy(async () => false),
  };
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the root directory and suggests close matches', async () => {
    const fs = createFs({
      '/proj': ['helper.js', 'other.txt'],
      '/proj/helper.js': 'file',
      '/proj/other.txt': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './helpr.js',
      '/proj',
      '/proj',
    );
    assert.strictEqual(result[0], './helper.js');
    assert(!result.includes('./other.txt'));
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = createFs({
      '/proj': ['src'],
      '/proj/src': ['helper.js'],
      '/proj/src/helper.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './src/helpr.js',
      '/proj',
      '/proj',
    );
    assert.strictEqual(result[0], './src/helper.js');
    assert(fs.readdir.calledWith(path.join('/proj', 'src')));
  });

  it('does not stat or descend into entries whose relative path is too long', async () => {
    const fs = createFs({
      '/proj': ['a.js', 'averyveryverylongdirectoryname', 'averyverylongfilename.js'],
      '/proj/a.js': 'file',
      '/proj/averyveryverylongdirectoryname': ['x.js'],
      '/proj/averyveryverylongdirectoryname/x.js': 'file',
      '/proj/averyverylongfilename.js': 'file',
    });
    await findAlternativeFiles(fs, './b.js', '/proj', '/proj');
    const statted = fs.stat.args.map(a => a[0]);
    assert(statted.includes(path.join('/proj', 'a.js')));
    assert(
      !statted.includes(path.join('/proj', 'averyverylongfilename.js')),
    );
    assert(
      !statted.includes(path.join('/proj', 'averyveryverylongdirectoryname')),
    );
    const read = fs.readdir.args.map(a => a[0]);
    assert(!read.includes(path.join('/proj', 'averyveryverylongdirectoryname')));
  });

  it('includes directories by default', async () => {
    const fs = createFs({
      '/proj': ['helper'],
      '/proj/helper': [],
    });
    const result = await findAlternativeFiles(fs, './helpr', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./helper']);
  });

  it('excludes top-level directories when includeDirectories is false', async () => {
    const fs = createFs({
      '/proj': ['helper'],
      '/proj/helper': [],
    });
    const result = await findAlternativeFiles(
      fs,
      './helpr',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    const fs = createFs({
      '/proj': ['helper.js'],
      '/proj/helper.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      'helpr.js',
      '/proj',
      '/proj',
      false,
    );
    assert.deepStrictEqual(result, ['helper.js']);
  });

  it('ignores entries that are neither files nor directories', async () => {
    const fs = createFs({
      '/proj': ['helper.js', 'helper2.js'],
      '/proj/helper.js': 'other',
      '/proj/helper2.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './helpr.js',
      '/proj',
      '/proj',
    );
    assert(!result.includes('./helper.js'));
    assert(result.includes('./helper2.js'));
  });

  it('strips extensions from suggestions when the specifier has none', async () => {
    const fs = createFs({
      '/proj': ['helper.js'],
      '/proj/helper.js': 'file',
    });
    const result = await findAlternativeFiles(fs, './helpr', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./helper']);
  });

  it('keeps extensions when includeExtension is true', async () => {
    const fs = createFs({
      '/proj': ['helper.js'],
      '/proj/helper.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './helpr',
      '/proj',
      '/proj',
      true,
      true,
      true,
    );
    assert.deepStrictEqual(result, ['./helper.js']);
  });

  it('returns at most two suggestions', async () => {
    const fs = createFs({
      '/proj': ['aaa1.js', 'aaa2.js', 'aaa3.js'],
      '/proj/aaa1.js': 'file',
      '/proj/aaa2.js': 'file',
      '/proj/aaa3.js': 'file',
    });
    const result = await findAlternativeFiles(fs, './aaa.js', '/proj', '/proj');
    assert.strictEqual(result.length, 2);
  });

  it('returns an empty array for an empty directory', async () => {
    const fs = createFs({'/proj': []});
    const result = await findAlternativeFiles(fs, './foo.js', '/proj', '/proj');
    assert.deepStrictEqual(result, []);
  });

  it('propagates errors from readdir', async () => {
    const fs = createFs({});
    await assert.rejects(
      findAlternativeFiles(fs, './foo.js', '/proj', '/proj'),
      /ENOTDIR/,
    );
  });
});
