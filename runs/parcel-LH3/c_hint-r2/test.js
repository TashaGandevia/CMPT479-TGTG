import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a mock FileSystem from a tree: {dirPath: [childNames...]}.
// Any path that is not a key of the tree is treated as a file.
function makeFs(tree, packageJsonPath = null) {
  return {
    readdir: sinon.spy(async p => {
      if (!Object.prototype.hasOwnProperty.call(tree, p)) {
        throw new Error('ENOTDIR ' + p);
      }
      // return in non-sorted (reverse) order on purpose
      return tree[p].slice().reverse();
    }),
    stat: sinon.spy(async p => {
      let isDir = Object.prototype.hasOwnProperty.call(tree, p);
      return {
        isDirectory: () => isDir,
        isFile: () => !isDir,
      };
    }),
    findAncestorFile: sinon.stub().returns(packageJsonPath),
    findNodeModule: sinon.stub().returns(null),
    findFirstFile: sinon.stub().returns(null),
    exists: sinon.stub().resolves(false),
    readFile: sinon.stub().rejects(new Error('not found')),
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the base directory and suggests close matches', async () => {
    let fs = makeFs({
      '/projA': ['index.js', 'other.txt'],
    });
    let result = await findAlternativeFiles(fs, './indx', '/projA', '/projA');
    assert.strictEqual(result[0], './index');
  });

  it('recurses into subdirectories and reports paths relative to basedir', async () => {
    let fs = makeFs({
      '/projB': ['lib', 'readme.md'],
      '/projB/lib': ['util.js'],
    });
    let result = await findAlternativeFiles(
      fs,
      './lib/utl.js',
      '/projB',
      '/projB',
    );
    assert.deepStrictEqual(result[0], './lib/util.js');
    assert(fs.readdir.calledWith('/projB/lib'));
  });

  it('includes directories by default', async () => {
    let fs = makeFs({
      '/projC': ['components'],
      '/projC/components': [],
    });
    let result = await findAlternativeFiles(
      fs,
      './component',
      '/projC',
      '/projC',
    );
    assert(result.includes('./components'));
  });

  it('excludes top-level directories when includeDirectories is false', async () => {
    let fs = makeFs({
      '/projD': ['components'],
      '/projD/components': [],
    });
    let result = await findAlternativeFiles(
      fs,
      './component',
      '/projD',
      '/projD',
      true,
      false,
    );
    assert(!result.includes('./components'));
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    let fs = makeFs({
      '/projE': ['index.js'],
    });
    let result = await findAlternativeFiles(
      fs,
      'indx',
      '/projE',
      '/projE',
      false,
    );
    assert.strictEqual(result[0], 'index');
  });

  it('skips entries whose relative path is not shorter than maxlength without stat-ing them', async () => {
    // specifier './a' => maxlength 13
    let longName = 'averyveryverylongfilename.js';
    let fs = makeFs({
      '/projF': [longName, 'a.js'],
    });
    await findAlternativeFiles(fs, './a', '/projF', '/projF');
    assert(!fs.stat.calledWith(path.join('/projF', longName)));
    assert(fs.stat.calledWith(path.join('/projF', 'a.js')));
  });

  it('does not traverse into directories that are too long', async () => {
    let longDir = 'averyveryverylongdirectoryname';
    let fs = makeFs({
      '/projG': [longDir],
      ['/projG/' + longDir]: ['x.js'],
    });
    await findAlternativeFiles(fs, './a', '/projG', '/projG');
    assert(!fs.readdir.calledWith('/projG/' + longDir));
  });

  it('starts searching at the package root when a package.json is found', async () => {
    let fs = makeFs(
      {
        '/projH': ['index.js', 'src'],
        '/projH/src': ['deep'],
        '/projH/src/deep': [],
      },
      '/projH/package.json',
    );
    let result = await findAlternativeFiles(
      fs,
      '../../index.js',
      '/projH/src/deep',
      '/',
    );
    assert.strictEqual(fs.readdir.firstCall.args[0], '/projH');
    assert(result.includes('../../index.js'));
  });

  it('starts searching at the project root when no package.json is found', async () => {
    let fs = makeFs({
      '/projI': ['index.js'],
    });
    await findAlternativeFiles(fs, './index.js', '/projI', '/projI');
    assert.strictEqual(fs.readdir.firstCall.args[0], '/projI');
  });

  it('returns at most two suggestions', async () => {
    let fs = makeFs({
      '/projJ': ['file1.js', 'file2.js', 'file3.js', 'file4.js'],
    });
    let result = await findAlternativeFiles(
      fs,
      './file5.js',
      '/projJ',
      '/projJ',
    );
    assert(result.length <= 2);
    assert(result.length > 0);
  });

  it('strips extensions from suggestions when the specifier has none', async () => {
    let fs = makeFs({
      '/projK': ['module.js'],
    });
    let result = await findAlternativeFiles(fs, './modul', '/projK', '/projK');
    assert.strictEqual(result[0], './module');
  });

  it('keeps extensions when includeExtension is true', async () => {
    let fs = makeFs({
      '/projL': ['module.js'],
    });
    let result = await findAlternativeFiles(
      fs,
      './module',
      '/projL',
      '/projL',
      true,
      true,
      true,
    );
    assert(result.includes('./module.js'));
  });

  it('propagates errors from readdir', async () => {
    let fs = makeFs({});
    fs.readdir = sinon.stub().rejects(new Error('boom'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './a', '/projM', '/projM'),
      /boom/,
    );
  });
});
