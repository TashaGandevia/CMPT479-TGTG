import assert from 'assert';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a tiny in-memory fake FileSystem from a list of files and directories.
function createFs(entries) {
  // entries: {'/project': ['a.js', 'src'], '/project/src': ['b.js']}
  // Anything that is a key is a directory; every other child is a file.
  const dirs = new Set(Object.keys(entries));
  const join = (a, b) => (a === '/' ? '/' + b : a + '/' + b);
  const files = new Set();
  for (const dir of Object.keys(entries)) {
    for (const child of entries[dir]) {
      const full = join(dir, child);
      if (!dirs.has(full)) files.add(full);
    }
  }

  const notFound = p => {
    const err = new Error('ENOENT: ' + p);
    err.code = 'ENOENT';
    return err;
  };

  return {
    readdir: sinon.spy(async dir => {
      if (!dirs.has(dir)) throw notFound(dir);
      return entries[dir].slice();
    }),
    stat: sinon.spy(async p => {
      if (dirs.has(p)) {
        return {isDirectory: () => true, isFile: () => false};
      }
      if (files.has(p)) {
        return {isDirectory: () => false, isFile: () => true};
      }
      throw notFound(p);
    }),
    exists: async p => dirs.has(p) || files.has(p),
    realpath: async p => p,
    // Used by resolveConfig to look for package.json; there is none in the fake tree.
    findAncestorFile: async (filenames, base, root) => {
      let current = base;
      // eslint-disable-next-line no-constant-condition
      while (true) {
        for (const name of filenames) {
          const candidate = join(current, name);
          if (files.has(candidate)) return candidate;
        }
        if (current === root || current === '/' || current === '') break;
        const idx = current.lastIndexOf('/');
        current = idx <= 0 ? '/' : current.slice(0, idx);
      }
      return null;
    },
    findFirstFile: async paths => {
      for (const p of paths) if (files.has(p)) return p;
      return null;
    },
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files from the root directory and returns the best match first', async () => {
    const fs = createFs({
      '/project': ['index.js', 'other.js', 'zzzzzz.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      './index',
      '/project',
      '/project',
    );
    assert.strictEqual(result[0], './index');
    assert(result.length <= 2);
  });

  it('reads the directory contents using fs.readdir and stats each entry', async () => {
    const fs = createFs({
      '/project': ['a.js', 'b.js'],
    });
    await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(fs.readdir.calledWith('/project'));
    assert(fs.stat.calledWith('/project/a.js'));
    assert(fs.stat.calledWith('/project/b.js'));
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = createFs({
      '/project': ['src'],
      '/project/src': ['foo.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      './src/foo.js',
      '/project',
      '/project',
    );
    assert(fs.readdir.calledWith('/project/src'));
    assert.strictEqual(result[0], './src/foo.js');
  });

  it('includes directories by default', async () => {
    const fs = createFs({
      '/project': ['src'],
      '/project/src': [],
    });
    const result = await findAlternativeFiles(fs, './src', '/project', '/project');
    assert.deepStrictEqual(result, ['./src']);
  });

  it('excludes directories when includeDirectories is false', async () => {
    const fs = createFs({
      '/project': ['src', 'srd.js'],
      '/project/src': [],
    });
    const result = await findAlternativeFiles(
      fs,
      './src',
      '/project',
      '/project',
      true,
      false,
    );
    assert(!result.includes('./src'));
  });

  it('omits the leading ./ when leadingDotSlash is false', async () => {
    const fs = createFs({
      '/project': ['index.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      'index.js',
      '/project',
      '/project',
      false,
    );
    assert.strictEqual(result[0], 'index.js');
  });

  it('computes paths relative to the base directory', async () => {
    const fs = createFs({
      '/project': ['index.js', 'src'],
      '/project/src': [],
    });
    const result = await findAlternativeFiles(
      fs,
      '../index.js',
      '/project/src',
      '/project',
    );
    assert.strictEqual(result[0], '../index.js');
  });

  it('does not stat entries whose relative path is longer than the specifier + 10', async () => {
    const longName = 'a-very-long-file-name-that-exceeds-the-limit.js';
    const fs = createFs({
      '/project': ['a.js', longName],
    });
    const result = await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(fs.stat.calledWith('/project/a.js'));
    assert(!fs.stat.calledWith('/project/' + longName));
    assert(!result.includes('./' + longName));
  });

  it('does not descend into directories whose relative path is too long', async () => {
    const longDir = 'a-very-long-directory-name-exceeding-limit';
    const fs = createFs({
      '/project': ['a.js', longDir],
      ['/project/' + longDir]: ['inner.js'],
    });
    await findAlternativeFiles(fs, './a.js', '/project', '/project');
    assert(!fs.readdir.calledWith('/project/' + longDir));
  });

  it('strips file extensions from candidates when the specifier has none', async () => {
    const fs = createFs({
      '/project': ['foo.js'],
    });
    const result = await findAlternativeFiles(fs, './foo', '/project', '/project');
    assert.deepStrictEqual(result, ['./foo']);
  });

  it('keeps file extensions when the specifier has an extension', async () => {
    const fs = createFs({
      '/project': ['foo.js'],
    });
    const result = await findAlternativeFiles(
      fs,
      './foo.js',
      '/project',
      '/project',
    );
    assert.deepStrictEqual(result, ['./foo.js']);
  });

  it('returns an empty array for an empty directory', async () => {
    const fs = createFs({
      '/project': [],
    });
    const result = await findAlternativeFiles(fs, './foo', '/project', '/project');
    assert.deepStrictEqual(result, []);
  });

  it('propagates errors thrown by fs.readdir', async () => {
    const fs = createFs({'/project': []});
    fs.readdir = sinon.stub().rejects(new Error('readdir failed'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './foo', '/project', '/project'),
      /readdir failed/,
    );
  });

  it('propagates errors thrown by fs.stat', async () => {
    const fs = createFs({'/project': ['a.js']});
    fs.stat = sinon.stub().rejects(new Error('stat failed'));
    await assert.rejects(
      () => findAlternativeFiles(fs, './a.js', '/project', '/project'),
      /stat failed/,
    );
  });
});
