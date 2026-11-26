import assert from 'assert';
import path from 'path';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

function makeFs(filePaths, extraDirs = []) {
  const files = new Set(filePaths);
  const dirs = new Set(['/']);

  function addDirChain(p) {
    let d = p;
    while (d !== '/' && !dirs.has(d)) {
      dirs.add(d);
      d = path.dirname(d);
    }
  }

  addDirChain('/project');
  for (const f of filePaths) addDirChain(path.dirname(f));
  for (const d of extraDirs) addDirChain(d);

  async function findAncestorFile(names, from, root) {
    let cur = from;
    while (true) {
      for (const name of names) {
        const candidate = path.join(cur, name);
        if (files.has(candidate)) return candidate;
      }
      if (cur === root || cur === path.dirname(cur)) return null;
      cur = path.dirname(cur);
    }
  }

  return {
    readdir: sinon.spy(async d => {
      if (!dirs.has(d)) throw new Error('ENOTDIR ' + d);
      return [...files, ...dirs]
        .filter(p => p !== d && path.dirname(p) === d)
        .map(p => path.basename(p));
    }),
    stat: sinon.spy(async p => {
      if (!files.has(p) && !dirs.has(p)) throw new Error('ENOENT ' + p);
      return {
        isDirectory: () => dirs.has(p),
        isFile: () => files.has(p),
      };
    }),
    findAncestorFile,
    findFirstFile: async names => {
      for (const n of names) if (files.has(n)) return n;
      return null;
    },
    findNodeModule: async () => null,
    exists: async p => files.has(p) || dirs.has(p),
    realpath: async p => p,
    cwd: () => '/project',
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files from the project root and suggests close matches', async () => {
    const fs = makeFs(['/project/foo.js', '/project/unrelated-long-name.txt']);
    const result = await findAlternativeFiles(
      fs,
      './fooo',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo']);
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = makeFs(['/project/src/lib/foo.js']);
    const result = await findAlternativeFiles(
      fs,
      './src/lib/fooo',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./src/lib/foo']);
    assert(fs.readdir.calledWith('/project/src'));
    assert(fs.readdir.calledWith('/project/src/lib'));
  });

  it('keeps the extension when the specifier has an extension', async () => {
    const fs = makeFs(['/project/foo.js']);
    const result = await findAlternativeFiles(
      fs,
      './foo.jx',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo.js']);
  });

  it('returns at most two suggestions', async () => {
    const fs = makeFs([
      '/project/foo1.js',
      '/project/foo2.js',
      '/project/foo3.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      './foo',
      '/project',
      '/project',
    );
    assert.strictEqual(result.length, 2);
    assert.deepStrictEqual(result, ['./foo1', './foo2']);
  });

  it('includes directories by default', async () => {
    const fs = makeFs(['/project/foo/bar.js']);
    const result = await findAlternativeFiles(
      fs,
      './fooo',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo']);
  });

  it('excludes directories when includeDirectories is false', async () => {
    const fs = makeFs(['/project/foo/bar.js']);
    const result = await findAlternativeFiles(
      fs,
      './fooo',
      '/project',
      '/project',
      true,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('still recurses into directories when includeDirectories is false', async () => {
    const fs = makeFs(['/project/dir/foo.js']);
    const result = await findAlternativeFiles(
      fs,
      './dir/fooo',
      '/project',
      '/project',
      true,
      false,
    );
    assert.deepStrictEqual(result, ['./dir/foo']);
  });

  it('excludes nested directories when includeDirectories is false', async () => {
    const fs = makeFs([], ['/project/a/bcd']);
    const result = await findAlternativeFiles(
      fs,
      'a/bce',
      '/project',
      '/project',
      false,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('includes nested directories when includeDirectories is true', async () => {
    const fs = makeFs([], ['/project/a/bcd']);
    const result = await findAlternativeFiles(
      fs,
      'a/bce',
      '/project',
      '/project',
      false,
      true,
    );
    assert.deepStrictEqual(result, ['a/bcd']);
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    const fs = makeFs(['/project/foo.js']);
    const result = await findAlternativeFiles(
      fs,
      'fooo',
      '/project',
      '/project',
      false,
    );
    assert.deepStrictEqual(result, ['foo']);
  });

  it('omits the leading ./ for nested files when leadingDotSlash is false', async () => {
    const fs = makeFs(['/project/a/bcd.js']);
    const result = await findAlternativeFiles(
      fs,
      'a/bce',
      '/project',
      '/project',
      false,
    );
    assert.deepStrictEqual(result, ['a/bcd']);
  });

  it('does not stat entries whose relative path is too long', async () => {
    const longName = 'x'.repeat(30) + '.js';
    const fs = makeFs(['/project/foo.js', '/project/' + longName]);
    await findAlternativeFiles(fs, './fooo', '/project', '/project');
    assert(fs.stat.calledWith('/project/foo.js'));
    assert(!fs.stat.calledWith('/project/' + longName));
  });

  it('does not descend into directories whose relative path is too long', async () => {
    const longDir = 'd'.repeat(30);
    const fs = makeFs(['/project/' + longDir + '/foo.js']);
    await findAlternativeFiles(fs, './fooo', '/project', '/project');
    assert(!fs.readdir.calledWith('/project/' + longDir));
  });

  it('uses a strict limit of specifier length + 10 for relative paths', async () => {
    // specifier './fooo' has length 6, so maxlength is 16
    const atLimit = 'a'.repeat(14); // './' + 14 = 16 -> excluded
    const belowLimit = 'b'.repeat(13); // './' + 13 = 15 -> included
    const fs = makeFs(['/project/' + atLimit, '/project/' + belowLimit]);
    await findAlternativeFiles(fs, './fooo', '/project', '/project');
    assert(!fs.stat.calledWith('/project/' + atLimit));
    assert(fs.stat.calledWith('/project/' + belowLimit));
  });

  it('starts searching from the package root when a package.json is found', async () => {
    const fs = makeFs([
      '/project/packages/app/package.json',
      '/project/packages/app/foo.js',
      '/project/other.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      './fooo',
      '/project/packages/app',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo']);
    assert(fs.readdir.calledWith('/project/packages/app'));
    assert(!fs.readdir.calledWith('/project'));
  });

  it('computes relative paths from the given directory', async () => {
    const fs = makeFs([
      '/project/package.json',
      '/project/src/foo.js',
      '/project/lib/foo.js',
    ]);
    const result = await findAlternativeFiles(
      fs,
      '../lib/fooo',
      '/project/src',
      '/project',
    );
    assert.deepStrictEqual(result, ['../lib/foo']);
  });

  it('returns an empty array when the directory is empty', async () => {
    const fs = makeFs([]);
    const result = await findAlternativeFiles(
      fs,
      './foo',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, []);
    assert(fs.stat.notCalled);
  });
});
