import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a small in-memory fake file system from a list of directories and files.
function createFs({dirs = [], files = []}) {
  const dirSet = new Set(dirs.map(d => path.normalize(d)));
  const fileSet = new Set(files.map(f => path.normalize(f)));
  // make sure all parent directories exist
  for (const p of [...dirSet, ...fileSet]) {
    let cur = path.dirname(p);
    while (cur !== path.dirname(cur)) {
      dirSet.add(cur);
      cur = path.dirname(cur);
    }
    dirSet.add(cur);
  }

  const isDir = p => dirSet.has(path.normalize(p));
  const isFile = p => fileSet.has(path.normalize(p));

  const fs = {
    readdir: async dir => {
      dir = path.normalize(dir);
      const names = new Set();
      for (const p of [...dirSet, ...fileSet]) {
        if (p !== dir && path.dirname(p) === dir) {
          names.add(path.basename(p));
        }
      }
      return [...names];
    },
    stat: async p => {
      if (!isDir(p) && !isFile(p)) {
        throw new Error('ENOENT: ' + p);
      }
      return {
        isDirectory: () => isDir(p),
        isFile: () => isFile(p),
      };
    },
    exists: async p => isDir(p) || isFile(p),
    findAncestorFile: async (filenames, from, root) => {
      let cur = from;
      while (true) {
        for (const name of filenames) {
          const candidate = path.join(cur, name);
          if (isFile(candidate)) return candidate;
        }
        if (cur === root || cur === path.dirname(cur)) return null;
        cur = path.dirname(cur);
      }
    },
    findFirstFile: async paths => paths.find(p => isFile(p)),
  };
  sinon.spy(fs, 'readdir');
  sinon.spy(fs, 'stat');
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the base directory with a leading ./', async () => {
    const fs = createFs({files: ['/project/src/foo.js', '/project/src/bar.js']});
    const result = await findAlternativeFiles(
      fs,
      './foo.js',
      '/project/src',
      '/project',
    );
    assert.strictEqual(result[0], './foo.js');
  });

  it('recurses into nested directories and collects files with relative paths', async () => {
    const fs = createFs({
      files: ['/project/lib/deep/target.js', '/project/other.txt'],
    });
    const result = await findAlternativeFiles(
      fs,
      './lib/deep/target.js',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './lib/deep/target.js');
    // directory was traversed
    assert(fs.readdir.calledWith(path.normalize('/project/lib/deep')));
  });

  it('includes directories by default', async () => {
    const fs = createFs({files: ['/project/components/a.js']});
    const result = await findAlternativeFiles(
      fs,
      './components',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './components');
  });

  it('does not collect top-level directories when includeDirectories is false', async () => {
    const fs = createFs({files: ['/project/components/a.js']});
    const result = await findAlternativeFiles(
      fs,
      './components',
      '/project',
      '/project',
      true,
      false,
    );
    assert(!result.includes('./components'));
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    const fs = createFs({files: ['/project/foo.js']});
    const result = await findAlternativeFiles(
      fs,
      'foo.js',
      '/project',
      '/project',
      false,
    );
    assert.strictEqual(result[0], 'foo.js');
  });

  it('strips extensions of candidates when specifier has no extension', async () => {
    const fs = createFs({files: ['/project/foo.js']});
    const result = await findAlternativeFiles(
      fs,
      './foo',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './foo');
  });

  it('keeps extensions when includeExtension is true', async () => {
    const fs = createFs({files: ['/project/foo.js']});
    const result = await findAlternativeFiles(
      fs,
      './foo',
      '/project',
      '/project',
      true,
      true,
      true,
    );
    assert(result.includes('./foo.js'));
    assert(!result.includes('./foo'));
  });

  it('does not stat entries whose relative path is >= specifier length + 10', async () => {
    // specifier './a.js' has length 6 => maxlength 16
    const fs = createFs({
      files: [
        '/project/abcdefghijk.js', // './abcdefghijk.js' length 16 -> excluded
        '/project/abcdefghij.js', // './abcdefghij.js' length 15 -> included
      ],
    });
    await findAlternativeFiles(fs, './a.js', '/project', '/project');
    const statted = fs.stat.args.map(a => path.normalize(a[0]));
    assert(statted.includes(path.normalize('/project/abcdefghij.js')));
    assert(!statted.includes(path.normalize('/project/abcdefghijk.js')));
  });

  it('does not traverse directories whose relative path is too long', async () => {
    const fs = createFs({
      files: ['/project/averyveryverylongdirectoryname/inner.js'],
    });
    await findAlternativeFiles(fs, './a.js', '/project', '/project');
    const readdirred = fs.readdir.args.map(a => path.normalize(a[0]));
    assert(
      !readdirred.includes(
        path.normalize('/project/averyveryverylongdirectoryname'),
      ),
    );
  });

  it('starts the search at the package root rather than the project root', async () => {
    const fs = createFs({
      files: [
        '/project/pkg/package.json',
        '/project/pkg/src/foo.js',
        '/project/outside.js',
      ],
    });
    const result = await findAlternativeFiles(
      fs,
      './foo.js',
      '/project/pkg/src',
      '/project',
    );
    const readdirred = fs.readdir.args.map(a => path.normalize(a[0]));
    assert(readdirred.includes(path.normalize('/project/pkg')));
    assert(!readdirred.includes(path.normalize('/project')));
    assert.strictEqual(result[0], './foo.js');
  });

  it('computes paths relative to the given dir, including parent traversal', async () => {
    const fs = createFs({files: ['/project/shared.js', '/project/src/x.js']});
    const result = await findAlternativeFiles(
      fs,
      '../shared.js',
      '/project/src',
      '/project',
    );
    assert.strictEqual(result[0], '../shared.js');
  });

  it('returns at most two suggestions', async () => {
    const fs = createFs({
      files: [
        '/project/a1.js',
        '/project/a2.js',
        '/project/a3.js',
        '/project/a4.js',
      ],
    });
    const result = await findAlternativeFiles(
      fs,
      './a1.js',
      '/project',
      '/project',
    );
    assert(result.length <= 2);
  });

  it('returns an empty array for an empty directory', async () => {
    const fs = createFs({dirs: ['/project']});
    const result = await findAlternativeFiles(
      fs,
      './foo.js',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, []);
  });
});
