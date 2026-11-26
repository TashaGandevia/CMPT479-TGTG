import assert from 'assert';
import path from 'path';
import sinon from 'sinon';

import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build an in-memory fake file system from a map of absolute path -> type.
function createFs(entries, {packageJson = null} = {}) {
  const dirnameOf = p => path.dirname(p);
  const fs = {
    readdir: sinon.spy(async dir => {
      return Object.keys(entries)
        .filter(p => dirnameOf(p) === dir)
        .map(p => path.basename(p));
    }),
    stat: sinon.spy(async p => {
      const type = entries[p];
      if (type == null) {
        throw new Error('ENOENT: ' + p);
      }
      return {
        isDirectory: () => type === 'dir',
        isFile: () => type === 'file',
      };
    }),
    findAncestorFile: sinon.spy(async () => packageJson),
    findNodeModule: sinon.spy(async () => null),
    findFirstFile: sinon.spy(async () => null),
    exists: sinon.spy(async () => false),
  };
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  const tree = {
    '/project/foo.js': 'file',
    '/project/bar.js': 'file',
    '/project/src': 'dir',
    '/project/src/index.js': 'file',
    '/project/src/util.js': 'file',
  };

  it('collects files found in the root directory', async () => {
    const fs = createFs(tree);
    const result = await findAlternativeFiles(
      fs,
      './fo.js',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo.js']);
    assert(fs.readdir.calledWith('/project'));
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = createFs(tree);
    const result = await findAlternativeFiles(
      fs,
      './src/utl.js',
      '/project',
      '/project',
    );
    assert(fs.readdir.calledWith('/project/src'));
    assert(result.includes('./src/util.js'));
    assert.strictEqual(result[0], './src/util.js');
  });

  it('includes directories by default', async () => {
    const fs = createFs(tree);
    const result = await findAlternativeFiles(
      fs,
      './sr',
      '/project',
      '/project',
    );
    assert(result.includes('./src'));
  });

  it('excludes directories when includeDirectories is false', async () => {
    const fs = createFs(tree);
    const result = await findAlternativeFiles(
      fs,
      './sr',
      '/project',
      '/project',
      true,
      false,
    );
    assert(!result.includes('./src'));
    // Directory is still traversed
    assert(fs.readdir.calledWith('/project/src'));
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    const fs = createFs(tree);
    const result = await findAlternativeFiles(
      fs,
      'fo.js',
      '/project',
      '/project',
      false,
    );
    assert.strictEqual(result[0], 'foo.js');
  });

  it('does not collect entries that are neither files nor directories', async () => {
    const fs = createFs({
      '/project/sock': 'other',
      '/project/foo.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './sock',
      '/project',
      '/project',
    );
    assert(fs.stat.calledWith('/project/sock'));
    assert(!result.includes('./sock'));
  });

  it('returns an empty list for an empty directory', async () => {
    const fs = createFs({});
    const result = await findAlternativeFiles(
      fs,
      './anything',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, []);
    assert(fs.readdir.calledOnce);
    assert(fs.stat.notCalled);
  });

  it('skips stat for items whose relative path is not shorter than maxlength', async () => {
    // specifier 'ab' => maxlength 12 (with leadingDotSlash false)
    const fs = createFs({
      '/project/abcdefghi.js': 'file', // length 12 -> skipped
      '/project/abcdefgh.js': 'file', // length 11 -> checked
    });
    await findAlternativeFiles(fs, 'ab', '/project', '/project', false);
    assert(!fs.stat.calledWith('/project/abcdefghi.js'));
    assert(fs.stat.calledWith('/project/abcdefgh.js'));
  });

  it('does not recurse into directories whose name is too long', async () => {
    const fs = createFs({
      '/project/averyverylongdirectoryname': 'dir',
      '/project/averyverylongdirectoryname/file.js': 'file',
      '/project/sm': 'dir',
      '/project/sm/file.js': 'file',
    });
    await findAlternativeFiles(fs, 'sm', '/project', '/project', false);
    assert(!fs.readdir.calledWith('/project/averyverylongdirectoryname'));
    assert(fs.readdir.calledWith('/project/sm'));
  });

  it('starts from the package root and computes paths relative to the given dir', async () => {
    const fs = createFs(tree, {packageJson: '/project/package.json'});
    const result = await findAlternativeFiles(
      fs,
      '../fo.js',
      '/project/src',
      '/project',
    );
    assert(fs.readdir.calledWith('/project'));
    assert.strictEqual(result[0], '../foo.js');
  });

  it('returns at most two suggestions', async () => {
    const fs = createFs({
      '/project/a1.js': 'file',
      '/project/a2.js': 'file',
      '/project/a3.js': 'file',
      '/project/a4.js': 'file',
    });
    const result = await findAlternativeFiles(
      fs,
      './a0.js',
      '/project',
      '/project',
    );
    assert.strictEqual(result.length, 2);
  });
});
