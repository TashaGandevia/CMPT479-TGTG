import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build an in-memory fs from a map of { absolutePath: null (file) | true (dir) }.
function createFs(entries) {
  let nodes = new Map();
  nodes.set('/', {type: 'dir'});
  for (let [p, kind] of Object.entries(entries)) {
    nodes.set(p, {type: kind === 'dir' ? 'dir' : kind === 'other' ? 'other' : 'file'});
    // make sure all parents exist
    let parent = path.dirname(p);
    while (parent !== path.dirname(parent)) {
      if (!nodes.has(parent)) nodes.set(parent, {type: 'dir'});
      parent = path.dirname(parent);
    }
  }

  let notFound = p => {
    let err = new Error('ENOENT: ' + p);
    err.code = 'ENOENT';
    return err;
  };

  let fs = {
    readdir: sinon.spy(async dir => {
      let node = nodes.get(dir);
      if (!node || node.type !== 'dir') throw notFound(dir);
      let items = [];
      for (let p of nodes.keys()) {
        if (p !== dir && p !== '/' && path.dirname(p) === dir) {
          items.push(path.basename(p));
        }
      }
      // deliberately unsorted (reverse) to make sure the implementation copes
      return items.sort().reverse();
    }),
    stat: sinon.spy(async p => {
      let node = nodes.get(p);
      if (!node) throw notFound(p);
      return {
        isDirectory: () => node.type === 'dir',
        isFile: () => node.type === 'file',
      };
    }),
    exists: async p => nodes.has(p),
    realpath: async p => p,
    readFile: async p => {
      throw notFound(p);
    },
    findAncestorFile: async (filenames, from, root) => {
      let cur = from;
      while (true) {
        for (let name of filenames) {
          let candidate = path.join(cur, name);
          let node = nodes.get(candidate);
          if (node && node.type === 'file') return candidate;
        }
        if (cur === root || cur === path.dirname(cur)) return null;
        cur = path.dirname(cur);
      }
    },
    findFirstFile: async files => {
      for (let f of files) {
        let node = nodes.get(f);
        if (node && node.type === 'file') return f;
      }
      return null;
    },
  };
  return fs;
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the root directory', async () => {
    let fs = createFs({'/proj/foo.js': 'file', '/proj/zzzzzzzz.txt': 'file'});
    let result = await findAlternativeFiles(fs, './foo.jz', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./foo.js']);
  });

  it('recurses into subdirectories', async () => {
    let fs = createFs({
      '/proj/sub': 'dir',
      '/proj/sub/deep': 'dir',
      '/proj/sub/deep/bar.js': 'file',
    });
    let result = await findAlternativeFiles(
      fs,
      './sub/deep/bar.jz',
      '/proj',
      '/proj',
    );
    assert.deepStrictEqual(result, ['./sub/deep/bar.js']);
  });

  it('includes directories by default', async () => {
    let fs = createFs({'/proj/lib': 'dir'});
    let result = await findAlternativeFiles(fs, './li', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./lib']);
  });

  it('excludes top-level directories when includeDirectories is false', async () => {
    let fs = createFs({'/proj/lib': 'dir'});
    let result = await findAlternativeFiles(
      fs,
      './li',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert.deepStrictEqual(result, []);
  });

  it('still collects files inside directories when includeDirectories is false', async () => {
    let fs = createFs({'/proj/lib': 'dir', '/proj/lib/a.js': 'file'});
    let result = await findAlternativeFiles(
      fs,
      './lib/a.jz',
      '/proj',
      '/proj',
      true,
      false,
    );
    assert.deepStrictEqual(result, ['./lib/a.js']);
  });

  it('omits the leading ./ for top-level items when leadingDotSlash is false', async () => {
    let fs = createFs({'/proj/foo.js': 'file'});
    let result = await findAlternativeFiles(fs, 'fo', '/proj', '/proj', false);
    assert.deepStrictEqual(result, ['foo']);
  });

  it('ignores entries that are neither files nor directories', async () => {
    let fs = createFs({'/proj/foo': 'other'});
    let result = await findAlternativeFiles(fs, './fo', '/proj', '/proj');
    assert.deepStrictEqual(result, []);
  });

  it('skips items whose relative path is too long and does not descend into them', async () => {
    let longDir = 'd'.repeat(30);
    let fs = createFs({
      ['/proj/' + longDir]: 'dir',
      ['/proj/' + longDir + '/x.js']: 'file',
      '/proj/ok.js': 'file',
    });
    let result = await findAlternativeFiles(fs, './ok.jz', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./ok.js']);
    assert.ok(!fs.readdir.calledWith('/proj/' + longDir));
    assert.ok(!fs.stat.calledWith('/proj/' + longDir));
  });

  it('descends into short directories', async () => {
    let fs = createFs({'/proj/a': 'dir', '/proj/a/b.js': 'file'});
    await findAlternativeFiles(fs, './a/b.jz', '/proj', '/proj');
    assert.ok(fs.readdir.calledWith('/proj'));
    assert.ok(fs.readdir.calledWith('/proj/a'));
  });

  it('strips extensions when the specifier has none', async () => {
    let fs = createFs({'/proj/foo.js': 'file'});
    let result = await findAlternativeFiles(fs, './fo', '/proj', '/proj');
    assert.deepStrictEqual(result, ['./foo']);
  });

  it('keeps extensions when includeExtension is true', async () => {
    let fs = createFs({'/proj/foo.js': 'file'});
    let result = await findAlternativeFiles(
      fs,
      './foo.j',
      '/proj',
      '/proj',
      true,
      true,
      true,
    );
    assert.deepStrictEqual(result, ['./foo.js']);
  });

  it('returns at most two suggestions', async () => {
    let fs = createFs({
      '/proj/fooa.js': 'file',
      '/proj/foob.js': 'file',
      '/proj/fooc.js': 'file',
      '/proj/food.js': 'file',
    });
    let result = await findAlternativeFiles(fs, './foo.js', '/proj', '/proj');
    assert.ok(result.length <= 2);
    assert.ok(result.length > 0);
  });

  it('starts scanning from the package root rather than the project root', async () => {
    let fs = createFs({
      '/proj/other.js': 'file',
      '/proj/packages/a/package.json': 'file',
      '/proj/packages/a/index.js': 'file',
      '/proj/packages/a/src': 'dir',
    });
    let result = await findAlternativeFiles(
      fs,
      '../index.jz',
      '/proj/packages/a/src',
      '/proj',
    );
    assert.ok(result.includes('../index.js'));
    assert.ok(fs.readdir.calledWith('/proj/packages/a'));
    assert.ok(!fs.readdir.calledWith('/proj'));
  });

  it('returns an empty list when the directory is empty', async () => {
    let fs = createFs({'/proj': 'dir'});
    let result = await findAlternativeFiles(fs, './foo', '/proj', '/proj');
    assert.deepStrictEqual(result, []);
  });

  it('rejects when readdir fails', async () => {
    let fs = createFs({'/proj/foo.js': 'file'});
    fs.readdir = async () => {
      throw new Error('boom');
    };
    await assert.rejects(
      () => findAlternativeFiles(fs, './foo', '/proj', '/proj'),
      /boom/,
    );
  });
});
