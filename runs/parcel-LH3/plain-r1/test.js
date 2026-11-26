import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a minimal in-memory FileSystem from a list of file paths.
function createFs(filePaths) {
  let dirs = new Map(); // dir path -> Set of child names
  let files = new Set();

  function ensureDir(d) {
    if (!dirs.has(d)) {
      dirs.set(d, new Set());
      let parent = path.dirname(d);
      if (parent !== d) {
        ensureDir(parent);
        dirs.get(parent).add(path.basename(d));
      }
    }
  }

  for (let f of filePaths) {
    files.add(f);
    let dir = path.dirname(f);
    ensureDir(dir);
    dirs.get(dir).add(path.basename(f));
  }

  return {
    readdir: sinon.spy(async dir => {
      if (!dirs.has(dir)) throw new Error('ENOENT: ' + dir);
      // Return in reverse order to make sure the function copes with any order
      return [...dirs.get(dir)].reverse();
    }),
    stat: sinon.spy(async p => {
      let isDir = dirs.has(p);
      let isFile = files.has(p);
      if (!isDir && !isFile) throw new Error('ENOENT: ' + p);
      return {
        isDirectory: () => isDir,
        isFile: () => isFile,
      };
    }),
    // Used by resolveConfig: no package.json found, so projectRoot is used
    findAncestorFile: sinon.spy(async () => null),
    findFirstFile: sinon.spy(async () => null),
    exists: sinon.spy(async () => false),
    realpath: async p => p,
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', function () {
  it('collects files from the package root and relativizes them to the base dir', async function () {
    let fs = createFs(['/project/src/index.js', '/project/src/other.txt']);
    let result = await findAlternativeFiles(
      fs,
      './idex.js',
      '/project/src',
      '/project',
    );
    assert.deepStrictEqual(result, ['./index.js']);
  });

  it('recurses into subdirectories', async function () {
    let fs = createFs(['/project/lib/util.js', '/project/readme.md']);
    let result = await findAlternativeFiles(
      fs,
      './lib/utl.js',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./lib/util.js']);
    assert(fs.readdir.calledWith('/project/lib'));
  });

  it('collects paths located above the base directory using ../', async function () {
    let fs = createFs(['/project/config.js', '/project/src/index.js']);
    let result = await findAlternativeFiles(
      fs,
      '../confg.js',
      '/project/src',
      '/project',
    );
    assert.deepStrictEqual(result, ['../config.js']);
  });

  it('includes directories by default', async function () {
    let fs = createFs(['/project/components/button.js']);
    let result = await findAlternativeFiles(
      fs,
      './componets',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./components']);
  });

  it('excludes directories when includeDirectories is false', async function () {
    let fs = createFs(['/project/components/button.js']);
    let result = await findAlternativeFiles(
      fs,
      './componets',
      '/project',
      '/project',
      true,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('omits the leading ./ when leadingDotSlash is false', async function () {
    let fs = createFs(['/project/src/index.js']);
    let result = await findAlternativeFiles(
      fs,
      'idex.js',
      '/project/src',
      '/project',
      false,
    );
    assert.deepStrictEqual(result, ['index.js']);
  });

  it('does not stat entries whose relative path is too long', async function () {
    let longName = 'averyveryverylongfilename.js';
    let fs = createFs(['/project/a.js', '/project/' + longName]);
    let result = await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(fs.stat.calledWith('/project/a.js'));
    assert(!fs.stat.calledWith('/project/' + longName));
    assert(!result.some(r => r.includes('averyvery')));
  });

  it('does not descend into directories whose relative path is too long', async function () {
    let fs = createFs(['/project/averyveryverylongdirectoryname/x.js']);
    await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(!fs.readdir.calledWith('/project/averyveryverylongdirectoryname'));
    assert(!fs.stat.calledWith('/project/averyveryverylongdirectoryname'));
  });

  it('returns an empty array when the root directory is empty of matches', async function () {
    let fs = createFs(['/project/zzzzzzzz.js']);
    let result = await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert.deepStrictEqual(result, []);
  });

  it('rejects when reading the root directory fails', async function () {
    let fs = createFs(['/project/a.js']);
    fs.readdir = sinon.stub().rejects(new Error('boom'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './a.js', '/project', '/project'),
      /boom/,
    );
  });
});
