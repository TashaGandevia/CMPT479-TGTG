import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Minimal in-memory file system exposing what findAlternativeFiles needs.
function createFs(filePaths, extraDirs = [], extraNodes = []) {
  const files = new Set(filePaths);
  const dirs = new Set(['/', ...extraDirs]);
  for (let f of [...files, ...extraDirs]) {
    let d = path.dirname(f);
    while (d && !dirs.has(d)) {
      dirs.add(d);
      let next = path.dirname(d);
      if (next === d) break;
      d = next;
    }
  }
  const others = new Set(extraNodes); // exist but neither file nor dir
  for (let o of others) {
    let d = path.dirname(o);
    while (!dirs.has(d)) {
      dirs.add(d);
      d = path.dirname(d);
    }
  }

  const fs = {
    async readdir(dir) {
      if (!dirs.has(dir)) throw new Error('ENOENT ' + dir);
      let names = new Set();
      for (let p of [...files, ...dirs, ...others]) {
        if (p !== dir && p !== '/' && path.dirname(p) === dir) {
          names.add(path.basename(p));
        }
      }
      // intentionally unsorted order (reverse) to exercise sorting
      return [...names].reverse();
    },
    async stat(p) {
      let isFile = files.has(p);
      let isDir = dirs.has(p);
      if (!isFile && !isDir && !others.has(p)) throw new Error('ENOENT ' + p);
      return {
        isFile: () => isFile,
        isDirectory: () => isDir,
      };
    },
    async exists(p) {
      return files.has(p) || dirs.has(p) || others.has(p);
    },
    async readFile(p) {
      if (!files.has(p)) throw new Error('ENOENT ' + p);
      return '{}';
    },
    async findAncestorFile(filenames, from, root) {
      let cur = from;
      while (true) {
        for (let name of filenames) {
          let candidate = path.join(cur, name);
          if (files.has(candidate)) return candidate;
        }
        if (cur === root || cur === path.dirname(cur)) return null;
        cur = path.dirname(cur);
      }
    },
    async findFirstFile(list) {
      for (let p of list) {
        if (files.has(p)) return p;
      }
      return null;
    },
  };
  sinon.spy(fs, 'readdir');
  sinon.spy(fs, 'stat');
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', function () {
  it('collects files in the package root directory and suggests close matches', async function () {
    const fs = createFs([
      '/project/package.json',
      '/project/src/index.js',
      '/project/src/utils.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      './utis',
      '/project/src',
      '/project',
    );
    assert.strictEqual(result[0], './utils');
  });

  it('recurses into subdirectories and collects nested files', async function () {
    const fs = createFs([
      '/project/package.json',
      '/project/src/lib/helper.js',
      '/project/src/index.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      './lib/helpr',
      '/project/src',
      '/project',
    );
    assert.ok(result.includes('./lib/helper'), JSON.stringify(result));
    assert.ok(
      fs.readdir.calledWith('/project/src/lib'),
      'nested directory should be read',
    );
  });

  it('collects directories when includeDirectories is true', async function () {
    const fs = createFs(
      ['/project/package.json', '/project/src/index.js'],
      ['/project/components'],
    );
    const result = await findAlternativeFiles(
      fs,
      './component',
      '/project',
      '/project',
      true,
      true,
    );
    assert.ok(result.includes('./components'), JSON.stringify(result));
  });

  it('does not collect top-level directories when includeDirectories is false', async function () {
    const fs = createFs(
      ['/project/package.json', '/project/index.js'],
      ['/project/components'],
    );
    const result = await findAlternativeFiles(
      fs,
      './components',
      '/project',
      '/project',
      true,
      false,
    );
    assert.ok(!result.includes('./components'), JSON.stringify(result));
  });

  it('still descends into directories when they are not collected', async function () {
    const fs = createFs(
      ['/project/package.json', '/project/components/button.js'],
      [],
    );
    const result = await findAlternativeFiles(
      fs,
      './components/buton',
      '/project',
      '/project',
      true,
      false,
    );
    assert.ok(fs.readdir.calledWith('/project/components'));
    assert.ok(result.includes('./components/button'), JSON.stringify(result));
  });

  it('omits the leading ./ when leadingDotSlash is false', async function () {
    const fs = createFs(['/project/package.json', '/project/src/utils.js']);
    const result = await findAlternativeFiles(
      fs,
      'utis',
      '/project/src',
      '/project',
      false,
    );
    assert.strictEqual(result[0], 'utils');
  });

  it('does not stat or descend into entries whose relative path is too long', async function () {
    const longFile = '/project/averyverylongfilename.js';
    const longDir = '/project/averyverylongdirectory';
    const fs = createFs([
      '/project/package.json',
      '/project/ab.js',
      longFile,
      longDir + '/inner.js',
    ]);
    await findAlternativeFiles(fs, './a', '/project', '/project');
    assert.ok(fs.stat.calledWith('/project/ab.js'));
    assert.ok(!fs.stat.calledWith(longFile), 'long file should not be stat-ed');
    assert.ok(!fs.stat.calledWith(longDir), 'long dir should not be stat-ed');
    assert.ok(
      !fs.readdir.calledWith(longDir),
      'long dir should not be traversed',
    );
  });

  it('ignores entries that are neither files nor directories', async function () {
    const fs = createFs(
      ['/project/package.json', '/project/real.js'],
      [],
      ['/project/socket.js'],
    );
    const result = await findAlternativeFiles(
      fs,
      './socket',
      '/project',
      '/project',
    );
    assert.ok(!result.includes('./socket'), JSON.stringify(result));
  });

  it('starts from the package root rather than the requesting directory', async function () {
    const fs = createFs([
      '/project/package.json',
      '/project/other.js',
      '/project/src/deep/index.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      '../../othr',
      '/project/src/deep',
      '/project',
    );
    assert.ok(fs.readdir.calledWith('/project'));
    assert.ok(result.includes('../../other'), JSON.stringify(result));
  });

  it('does not read directories above the package root', async function () {
    const fs = createFs([
      '/package.json',
      '/outside.js',
      '/project/package.json',
      '/project/inside.js',
    ]);
    await findAlternativeFiles(fs, './insid', '/project', '/');
    assert.ok(!fs.readdir.calledWith('/'), 'root above package not read');
    assert.ok(fs.readdir.calledWith('/project'));
  });

  it('strips extensions from suggestions when specifier has none, and keeps them otherwise', async function () {
    const fs = createFs(['/project/package.json', '/project/utils.js']);
    const noExt = await findAlternativeFiles(
      fs,
      './utis',
      '/project',
      '/project',
    );
    assert.strictEqual(noExt[0], './utils');

    const withExt = await findAlternativeFiles(
      fs,
      './utis.js',
      '/project',
      '/project',
    );
    assert.strictEqual(withExt[0], './utils.js');
  });

  it('returns at most two suggestions', async function () {
    const fs = createFs([
      '/project/package.json',
      '/project/fooa.js',
      '/project/foob.js',
      '/project/fooc.js',
      '/project/food.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      './foo',
      '/project',
      '/project',
    );
    assert.ok(result.length <= 2);
  });
});
