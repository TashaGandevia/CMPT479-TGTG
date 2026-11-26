import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a fake file system from a tree description.
// A value of `null` is a file, an object is a directory.
function createFs(tree, packageJsonPath = null) {
  function lookup(p) {
    let parts = path.normalize(p).split(path.sep).filter(Boolean);
    let node = tree;
    for (let part of parts) {
      if (node == null || typeof node !== 'object' || !(part in node)) {
        throw new Error('ENOENT: ' + p);
      }
      node = node[part];
    }
    return node;
  }

  return {
    readdir: sinon.spy(async dir => {
      let node = lookup(dir);
      if (node === null) throw new Error('ENOTDIR: ' + dir);
      return Object.keys(node);
    }),
    stat: sinon.spy(async p => {
      let node = lookup(p);
      return {
        isDirectory: () => node !== null,
        isFile: () => node === null,
      };
    }),
    findAncestorFile: sinon.stub().resolves(packageJsonPath),
    findFirstFile: sinon.stub().resolves(packageJsonPath),
    exists: sinon.stub().resolves(false),
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the root directory', async () => {
    let fs = createFs({proj: {'index.js': null, 'other.txt': null}});
    let result = await findAlternativeFiles(
      fs,
      './index.js',
      '/proj',
      '/proj',
    );
    assert.strictEqual(result[0], './index.js');
  });

  it('recurses into subdirectories and collects nested files', async () => {
    let fs = createFs({proj: {sub: {'file.js': null}}});
    let result = await findAlternativeFiles(
      fs,
      './sub/file.js',
      '/proj',
      '/proj',
    );
    assert.strictEqual(result[0], './sub/file.js');
    assert(fs.readdir.calledWith(path.join('/proj', 'sub')));
  });

  it('includes directories by default', async () => {
    let fs = createFs({proj: {sub: {}}});
    let result = await findAlternativeFiles(fs, './sub', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./sub']);
  });

  it('excludes directories when includeDirectories is false', async () => {
    let fs = createFs({proj: {sub: {}}});
    let result = await findAlternativeFiles(
      fs,
      './sub',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    let fs = createFs({proj: {'index.js': null}});
    let result = await findAlternativeFiles(
      fs,
      'index.js',
      '/proj',
      '/proj',
      false,
    );
    assert.strictEqual(result[0], 'index.js');
  });

  it('keeps omitting the leading ./ for nested files when leadingDotSlash is false', async () => {
    let fs = createFs({proj: {sub: {'file.js': null}}});
    let result = await findAlternativeFiles(
      fs,
      'sub/file.js',
      '/proj',
      '/proj',
      false,
    );
    assert.strictEqual(result[0], 'sub/file.js');
  });

  it('does not stat or descend into entries whose relative path is too long', async () => {
    let fs = createFs({
      proj: {
        'a.js': null,
        averyverylongdirectoryname: {'x.js': null},
        'averyverylongfilename.js': null,
      },
    });
    await findAlternativeFiles(fs, './a.js', '/proj', '/proj');

    let statted = fs.stat.args.map(a => a[0]);
    assert(statted.includes(path.join('/proj', 'a.js')));
    assert(!statted.includes(path.join('/proj', 'averyverylongdirectoryname')));
    assert(!statted.includes(path.join('/proj', 'averyverylongfilename.js')));

    let read = fs.readdir.args.map(a => a[0]);
    assert.deepStrictEqual(read, ['/proj']);
  });

  it('strips extensions from candidates when the specifier has none', async () => {
    let fs = createFs({proj: {'index.js': null}});
    let result = await findAlternativeFiles(fs, './index', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./index']);
  });

  it('starts searching at the package root, not the given directory', async () => {
    let fs = createFs(
      {proj: {'package.json': null, lib: {'x.js': null}, src: {}}},
      '/proj/package.json',
    );
    let result = await findAlternativeFiles(
      fs,
      '../lib/x.js',
      '/proj/src',
      '/proj',
    );
    assert.strictEqual(result[0], '../lib/x.js');
    assert.strictEqual(fs.readdir.args[0][0], '/proj');
  });

  it('returns at most two suggestions', async () => {
    let fs = createFs({
      proj: {'a1.js': null, 'a2.js': null, 'a3.js': null, 'a4.js': null},
    });
    let result = await findAlternativeFiles(fs, './a1.js', '/proj', '/proj');
    assert(result.length <= 2);
    assert.strictEqual(result[0], './a1.js');
  });

  it('returns an empty array for an empty directory', async () => {
    let fs = createFs({proj: {}});
    let result = await findAlternativeFiles(fs, './foo.js', '/proj', '/proj');
    assert.deepStrictEqual(result, []);
  });
});
