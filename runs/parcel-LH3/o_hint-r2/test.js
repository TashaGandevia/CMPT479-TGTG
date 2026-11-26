import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Minimal in-memory file system stub with the methods used by
// findAlternativeFiles / resolveConfig / findAllFilesUp.
function makeFs(filePaths) {
  let files = new Set(filePaths);
  let dirs = new Set();
  for (let f of filePaths) {
    let d = path.dirname(f);
    while (!dirs.has(d)) {
      dirs.add(d);
      let parent = path.dirname(d);
      if (parent === d) break;
      d = parent;
    }
  }

  let fs = {
    readdir: sinon.spy(async dir => {
      let names = new Set();
      for (let p of [...files, ...dirs]) {
        if (p !== dir && path.dirname(p) === dir) names.add(path.basename(p));
      }
      return [...names];
    }),
    stat: sinon.spy(async p => {
      let isDir = dirs.has(p);
      let isFile = files.has(p);
      if (!isDir && !isFile) throw new Error('ENOENT: ' + p);
      return {isDirectory: () => isDir, isFile: () => isFile};
    }),
    exists: async p => files.has(p) || dirs.has(p),
    findAncestorFile: async (filenames, from, root) => {
      let cur = from;
      while (true) {
        for (let name of filenames) {
          let candidate = path.join(cur, name);
          if (files.has(candidate)) return candidate;
        }
        if (cur === root) return null;
        let parent = path.dirname(cur);
        if (parent === cur) return null;
        cur = parent;
      }
    },
  };
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the root directory as relative paths with leading ./', async () => {
    let fs = makeFs(['/project/a.js', '/project/zzzzzzz.js']);
    let result = await findAlternativeFiles(
      fs,
      './a.jx',
      '/project',
      '/project',
    );
    assert.ok(result.includes('./a.js'), JSON.stringify(result));
    assert.strictEqual(result[0], './a.js');
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    let fs = makeFs(['/project/a.js']);
    let result = await findAlternativeFiles(
      fs,
      'a.jx',
      '/project',
      '/project',
      false,
    );
    assert.deepStrictEqual(result, ['a.js']);
  });

  it('recurses into subdirectories', async () => {
    let fs = makeFs(['/project/lib/x.js']);
    let result = await findAlternativeFiles(
      fs,
      './lib/y.js',
      '/project',
      '/project',
    );
    assert.ok(result.includes('./lib/x.js'), JSON.stringify(result));
    assert.ok(fs.readdir.calledWith('/project/lib'));
  });

  it('includes directories by default', async () => {
    let fs = makeFs(['/project/foo/inner.js', '/project/fob.js']);
    let result = await findAlternativeFiles(
      fs,
      './fox',
      '/project',
      '/project',
    );
    assert.ok(result.includes('./foo'), JSON.stringify(result));
    assert.ok(result.includes('./fob'), JSON.stringify(result));
  });

  it('excludes directories when includeDirectories is false', async () => {
    let fs = makeFs(['/project/foo/inner.js', '/project/fob.js']);
    let result = await findAlternativeFiles(
      fs,
      './fox',
      '/project',
      '/project',
      true,
      false,
    );
    assert.ok(result.includes('./fob'), JSON.stringify(result));
    assert.ok(!result.includes('./foo'), JSON.stringify(result));
  });

  it('still descends into directories when includeDirectories is false', async () => {
    let fs = makeFs(['/project/foo/fox.js']);
    let result = await findAlternativeFiles(
      fs,
      './foo/fox.jx',
      '/project',
      '/project',
      true,
      false,
    );
    assert.ok(result.includes('./foo/fox.js'), JSON.stringify(result));
    assert.ok(!result.includes('./foo'), JSON.stringify(result));
  });

  it('does not stat or descend into entries whose relative path is too long', async () => {
    let longFile = 'abcdefghijklmnopqrstuvwxyz.js';
    let longDir = 'abcdefghijklmnopqrstuvwxyzdir';
    let fs = makeFs([
      '/project/a.js',
      '/project/' + longFile,
      '/project/' + longDir + '/inner.js',
    ]);
    let result = await findAlternativeFiles(
      fs,
      './a.jx',
      '/project',
      '/project',
    );
    assert.ok(result.includes('./a.js'));
    let statted = fs.stat.args.map(a => a[0]);
    assert.ok(statted.includes('/project/a.js'));
    assert.ok(!statted.includes('/project/' + longFile));
    assert.ok(!statted.includes('/project/' + longDir));
    let read = fs.readdir.args.map(a => a[0]);
    assert.ok(!read.includes('/project/' + longDir));
  });

  it('stats entries whose relative path is within the max length', async () => {
    let fs = makeFs(['/project/a.js', '/project/b.js']);
    await findAlternativeFiles(fs, './a.jx', '/project', '/project');
    let statted = fs.stat.args.map(a => a[0]);
    assert.ok(statted.includes('/project/a.js'));
    assert.ok(statted.includes('/project/b.js'));
  });

  it('strips extensions when the specifier has none', async () => {
    let fs = makeFs(['/project/a.js']);
    let result = await findAlternativeFiles(fs, './a', '/project', '/project');
    assert.deepStrictEqual(result, ['./a']);
  });

  it('keeps extensions when includeExtension is true', async () => {
    let fs = makeFs(['/project/a.js']);
    let result = await findAlternativeFiles(
      fs,
      './a',
      '/project',
      '/project',
      true,
      true,
      true,
    );
    assert.ok(result.includes('./a.js'), JSON.stringify(result));
  });

  it('starts searching from the package root, not above it', async () => {
    let fs = makeFs([
      '/project/top.js',
      '/project/pkg/package.json',
      '/project/pkg/src/index.js',
    ]);
    let result = await findAlternativeFiles(
      fs,
      '../../top.jx',
      '/project/pkg/src',
      '/project',
    );
    assert.ok(!result.includes('../../top.js'), JSON.stringify(result));
    let read = fs.readdir.args.map(a => a[0]);
    assert.ok(read.includes('/project/pkg'));
    assert.ok(!read.includes('/project'));
  });

  it('computes paths relative to the given dir', async () => {
    let fs = makeFs(['/project/package.json', '/project/src/a.js']);
    let result = await findAlternativeFiles(
      fs,
      './a.jx',
      '/project/src',
      '/project',
    );
    assert.ok(result.includes('./a.js'), JSON.stringify(result));
  });

  it('returns at most two suggestions', async () => {
    let fs = makeFs([
      '/project/a1.js',
      '/project/a2.js',
      '/project/a3.js',
      '/project/a4.js',
    ]);
    let result = await findAlternativeFiles(
      fs,
      './a5.js',
      '/project',
      '/project',
    );
    assert.ok(result.length <= 2);
  });

  it('returns an empty array for an empty directory', async () => {
    let fs = makeFs(['/project/package.json']);
    fs.readdir = sinon.spy(async () => []);
    let result = await findAlternativeFiles(
      fs,
      './a.js',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, []);
  });
});
