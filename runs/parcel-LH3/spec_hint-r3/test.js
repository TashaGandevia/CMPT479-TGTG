import assert from 'assert';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a small in-memory fake file system (posix paths).
function makeFs({dirs = [], files = [], pkg = '/proj/package.json'} = {}) {
  const dirSet = new Set(dirs);
  const fileSet = new Set(files);

  const childrenOf = dir => {
    const prefix = dir.endsWith('/') ? dir : dir + '/';
    const names = new Set();
    for (const p of [...dirSet, ...fileSet]) {
      if (p.startsWith(prefix) && p.length > prefix.length) {
        names.add(p.slice(prefix.length).split('/')[0]);
      }
    }
    return [...names];
  };

  return {
    readdir: sinon.spy(async dir => {
      if (!dirSet.has(dir)) throw new Error('ENOTDIR ' + dir);
      // Deliberately unsorted (reverse) to make sure results don't depend on it
      return childrenOf(dir).reverse();
    }),
    stat: sinon.spy(async p => {
      if (!dirSet.has(p) && !fileSet.has(p)) throw new Error('ENOENT ' + p);
      return {
        isDirectory: () => dirSet.has(p),
        isFile: () => fileSet.has(p),
      };
    }),
    findAncestorFile: sinon.spy(async () => pkg),
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files from the package root and suggests close matches', async () => {
    const fs = makeFs({
      dirs: ['/proj'],
      files: ['/proj/package.json', '/proj/foo.js', '/proj/zzzzzz.js'],
    });
    const result = await findAlternativeFiles(fs, './fo.js', '/proj', '/proj');
    assert(fs.readdir.calledWith('/proj'));
    assert.strictEqual(result[0], './foo.js');
    assert(result.length <= 2);
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/bar'],
      files: ['/proj/package.json', '/proj/bar/baz.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      './bar/bz.js',
      '/proj',
      '/proj',
    );
    assert(fs.readdir.calledWith('/proj/bar'));
    assert(result.includes('./bar/baz.js'), JSON.stringify(result));
  });

  it('includes directories by default', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/components'],
      files: ['/proj/package.json'],
    });
    const result = await findAlternativeFiles(
      fs,
      './component',
      '/proj',
      '/proj',
    );
    assert(result.includes('./components'), JSON.stringify(result));
  });

  it('does not collect directories when includeDirectories is false', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/components'],
      files: ['/proj/package.json'],
    });
    const result = await findAlternativeFiles(
      fs,
      './component',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert(!result.includes('./components'), JSON.stringify(result));
  });

  it('still recurses into directories when includeDirectories is false', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/bar'],
      files: ['/proj/package.json', '/proj/bar/baz.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      './bar/bz.js',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert(fs.readdir.calledWith('/proj/bar'));
    assert(result.includes('./bar/baz.js'), JSON.stringify(result));
  });

  it('skips items whose relative path is too long (no stat, no recursion)', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/averyveryverylongdirectoryname'],
      files: [
        '/proj/package.json',
        '/proj/averyveryverylongfilename.js',
        '/proj/averyveryverylongdirectoryname/x.js',
        '/proj/ab.js',
      ],
    });
    // maxlength = './a'.length + 10 = 13
    const result = await findAlternativeFiles(fs, './a', '/proj', '/proj');
    assert(!fs.stat.calledWith('/proj/averyveryverylongfilename.js'));
    assert(!fs.stat.calledWith('/proj/averyveryverylongdirectoryname'));
    assert(!fs.readdir.calledWith('/proj/averyveryverylongdirectoryname'));
    assert(fs.stat.calledWith('/proj/ab.js'));
    assert(!result.includes('./averyveryverylongfilename'));
    assert(!result.includes('./averyveryverylongfilename.js'));
  });

  it('respects leadingDotSlash = false for top-level entries', async () => {
    const fs = makeFs({
      dirs: ['/proj'],
      files: ['/proj/package.json', '/proj/foo.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      'fo.js',
      '/proj',
      '/proj',
      false,
    );
    assert(result.includes('foo.js'), JSON.stringify(result));
    assert(!result.includes('./foo.js'));
  });

  it('computes paths relative to the given dir', async () => {
    const fs = makeFs({
      dirs: ['/proj', '/proj/src', '/proj/lib'],
      files: ['/proj/package.json', '/proj/lib/util.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      '../lib/utl.js',
      '/proj/src',
      '/proj',
    );
    assert(result.includes('../lib/util.js'), JSON.stringify(result));
  });

  it('falls back to the project root when no package.json is found', async () => {
    const fs = makeFs({
      dirs: ['/proj'],
      files: ['/proj/foo.js'],
      pkg: null,
    });
    const result = await findAlternativeFiles(fs, './fo.js', '/proj', '/proj');
    assert(fs.readdir.calledWith('/proj'));
    assert(result.includes('./foo.js'), JSON.stringify(result));
  });

  it('propagates errors from fs.readdir', async () => {
    const fs = makeFs({dirs: ['/proj'], files: ['/proj/package.json']});
    fs.readdir = sinon.stub().rejects(new Error('boom'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './foo', '/proj', '/proj'),
      /boom/,
    );
  });

  it('returns at most two suggestions', async () => {
    const fs = makeFs({
      dirs: ['/proj'],
      files: [
        '/proj/package.json',
        '/proj/fooa.js',
        '/proj/foob.js',
        '/proj/fooc.js',
        '/proj/food.js',
      ],
    });
    const result = await findAlternativeFiles(fs, './foo.js', '/proj', '/proj');
    assert(result.length <= 2);
    assert(result.length > 0);
  });
});
