import assert from 'assert';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a small in-memory fake FileSystem from a tree description.
// `tree` maps directory path -> array of entry names.
// `files` is the set of paths that are files (anything in a dir listing that is
// not a file is treated as a directory).
function createFakeFs({tree, files, pkgPath = null}) {
  const fileSet = new Set(files);
  return {
    readdir: sinon.spy(async dir => {
      if (!(dir in tree)) {
        throw new Error('ENOENT: ' + dir);
      }
      // return a copy in deliberately unsorted (reverse) order
      return tree[dir].slice().reverse();
    }),
    stat: sinon.spy(async p => ({
      isFile: () => fileSet.has(p),
      isDirectory: () => !fileSet.has(p) && p in tree,
    })),
    findAncestorFile: sinon.spy(async () => pkgPath),
  };
}

function baseFs(overrides = {}) {
  return createFakeFs({
    tree: {
      '/project': ['package.json', 'index.js', 'src'],
      '/project/src': ['util.js'],
    },
    files: [
      '/project/package.json',
      '/project/index.js',
      '/project/src/util.js',
    ],
    pkgPath: '/project/package.json',
    ...overrides,
  });
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files from the package root and suggests the closest match', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './indx.js',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './index.js');
    assert(result.length <= 2);
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './src/utils.js',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './src/util.js');
    assert(fs.readdir.calledWith('/project/src'));
  });

  it('includes directories by default', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './src',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './src');
  });

  it('does not collect directories when includeDirectories is false', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './src',
      '/project',
      '/project',
      true,
      false,
    );
    assert(!result.includes('./src'));
    // but it still descends into the directory
    assert(fs.readdir.calledWith('/project/src'));
  });

  it('skips stat and recursion for entries whose relative path is too long', async () => {
    const longDir = 'averyveryverylongdirectoryname';
    const fs = createFakeFs({
      tree: {
        '/project': ['a.js', longDir],
        ['/project/' + longDir]: ['b.js'],
      },
      files: ['/project/a.js', '/project/' + longDir + '/b.js'],
      pkgPath: '/project/package.json',
    });
    const result = await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert.strictEqual(result[0], './a.js');
    assert(fs.stat.calledWith('/project/a.js'));
    assert(!fs.stat.calledWith('/project/' + longDir));
    assert(!fs.readdir.calledWith('/project/' + longDir));
    assert(!result.some(r => r.includes(longDir)));
  });

  it('starts scanning at the package root found via package.json, not above it', async () => {
    const fs = createFakeFs({
      tree: {
        '/project': ['outside.js', 'pkg'],
        '/project/pkg': ['package.json', 'inside.js'],
      },
      files: [
        '/project/outside.js',
        '/project/pkg/package.json',
        '/project/pkg/inside.js',
      ],
      pkgPath: '/project/pkg/package.json',
    });
    const result = await findAlternativeFiles(
      fs,
      './inside.js',
      '/project/pkg',
      '/project',
    );
    assert.strictEqual(result[0], './inside.js');
    assert(!fs.readdir.calledWith('/project'));
    assert(fs.readdir.calledWith('/project/pkg'));
  });

  it('falls back to the project root when no package.json is found', async () => {
    const fs = baseFs({pkgPath: null});
    const result = await findAlternativeFiles(
      fs,
      './indx.js',
      '/project',
      '/project',
    );
    assert(fs.readdir.calledWith('/project'));
    assert.strictEqual(result[0], './index.js');
  });

  it('strips extensions from candidates when the specifier has none', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './inde',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './index');
  });

  it('keeps extensions when includeExtension is true', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      './inde',
      '/project',
      '/project',
      true,
      true,
      true,
    );
    assert.strictEqual(result[0], './index.js');
  });

  it('omits the leading ./ for top-level entries when leadingDotSlash is false', async () => {
    const fs = baseFs();
    const result = await findAlternativeFiles(
      fs,
      'indx.js',
      '/project',
      '/project',
      false,
    );
    assert.strictEqual(result[0], 'index.js');
  });

  it('propagates errors from fs.readdir', async () => {
    const fs = baseFs();
    fs.readdir = sinon.stub().rejects(new Error('boom'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './index.js', '/project', '/project'),
      /boom/,
    );
  });

  it('returns at most two suggestions', async () => {
    const fs = createFakeFs({
      tree: {'/project': ['a1.js', 'a2.js', 'a3.js', 'a4.js']},
      files: [
        '/project/a1.js',
        '/project/a2.js',
        '/project/a3.js',
        '/project/a4.js',
      ],
      pkgPath: '/project/package.json',
    });
    const result = await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(result.length <= 2);
  });
});
