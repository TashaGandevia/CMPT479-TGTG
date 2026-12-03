import assert from 'assert';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

// Build a minimal in-memory fake file system.
// A tree node is either `null` (a file) or an object (a directory).
function createFs(tree, {packageJson = null} = {}) {
  function lookup(p) {
    let parts = p.split('/').filter(Boolean);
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
      return Object.keys(node);
    }),
    stat: sinon.spy(async p => {
      let node = lookup(p);
      return {
        isDirectory: () => node !== null,
        isFile: () => node === null,
      };
    }),
    findAncestorFile: sinon.spy(async () => packageJson),
    findNodeModule: sinon.spy(async () => null),
    findFirstFile: sinon.spy(async () => null),
    exists: sinon.spy(async () => false),
  };
}

describe('findAllFilesUp (via findAlternativeFiles)', function () {
  it('collects files from the root directory and returns a matching one', async function () {
    let fs = createFs({
      p1: {'index.js': null, 'other.txt': null},
    });
    let result = await findAlternativeFiles(fs, './index', '/p1', '/p1');
    assert.strictEqual(result[0], './index');
  });

  it('reads the project root directory when there is no package.json', async function () {
    let fs = createFs({
      p2: {'a.js': null},
    });
    await findAlternativeFiles(fs, './a', '/p2', '/p2');
    assert(fs.readdir.calledWith('/p2'));
  });

  it('recurses into subdirectories and collects nested files', async function () {
    let fs = createFs({
      p3: {src: {'util.js': null}},
    });
    let result = await findAlternativeFiles(fs, './src/util', '/p3', '/p3');
    assert(fs.readdir.calledWith('/p3'));
    assert(fs.readdir.calledWith('/p3/src'));
    assert(result.includes('./src/util'));
  });

  it('includes directories by default', async function () {
    let fs = createFs({
      p4: {src: {'util.js': null}},
    });
    let result = await findAlternativeFiles(fs, './src', '/p4', '/p4');
    assert(result.includes('./src'));
  });

  it('excludes directories when includeDirectories is false but still recurses into them', async function () {
    let fs = createFs({
      p5: {src: {'util.js': null}},
    });
    let result = await findAlternativeFiles(
      fs,
      './src',
      '/p5',
      '/p5',
      true,
      false,
    );
    assert(!result.includes('./src'));
    assert(fs.readdir.calledWith('/p5/src'));
  });

  it('omits the leading ./ when leadingDotSlash is false', async function () {
    let fs = createFs({
      p6: {'index.js': null},
    });
    let result = await findAlternativeFiles(
      fs,
      'index',
      '/p6',
      '/p6',
      false,
    );
    assert.strictEqual(result[0], 'index');
  });

  it('does not stat items whose relative path is too long', async function () {
    let fs = createFs({
      p7: {
        'a.js': null,
        'averyveryverylongfilenamethatistoolong.js': null,
      },
    });
    let result = await findAlternativeFiles(fs, './a.js', '/p7', '/p7');
    let statted = fs.stat.args.map(args => args[0]);
    assert(statted.includes('/p7/a.js'));
    assert(!statted.includes('/p7/averyveryverylongfilenamethatistoolong.js'));
    assert(!result.some(r => r.includes('toolong')));
  });

  it('does not recurse into directories whose relative path is too long', async function () {
    let fs = createFs({
      p8: {
        'a.js': null,
        averyveryverylongdirectorynamethatistoolong: {'x.js': null},
      },
    });
    await findAlternativeFiles(fs, './a.js', '/p8', '/p8');
    assert(
      !fs.readdir.calledWith('/p8/averyveryverylongdirectorynamethatistoolong'),
    );
  });

  it('strips extensions from candidates when the specifier has no extension', async function () {
    let fs = createFs({
      p9: {'foo.js': null},
    });
    let result = await findAlternativeFiles(fs, './foo', '/p9', '/p9');
    assert(result.includes('./foo'));
    assert(!result.includes('./foo.js'));
  });

  it('keeps extensions when the specifier has an extension', async function () {
    let fs = createFs({
      p10: {'foo.js': null},
    });
    let result = await findAlternativeFiles(fs, './foo.js', '/p10', '/p10');
    assert(result.includes('./foo.js'));
  });

  it('starts scanning at the package root when a package.json is found', async function () {
    let fs = createFs(
      {
        p11: {
          pkg: {'package.json': null, 'a.js': null, src: {}},
        },
      },
      {packageJson: '/p11/pkg/package.json'},
    );
    let result = await findAlternativeFiles(
      fs,
      '../a',
      '/p11/pkg/src',
      '/p11',
      false,
    );
    assert.strictEqual(fs.readdir.firstCall.args[0], '/p11/pkg');
    assert(result.includes('../a'));
  });

  it('returns an empty array for an empty directory', async function () {
    let fs = createFs({p12: {}});
    let result = await findAlternativeFiles(fs, './nothing', '/p12', '/p12');
    assert.deepStrictEqual(result, []);
  });

  it('returns at most two suggestions', async function () {
    let fs = createFs({
      p13: {'ab1.js': null, 'ab2.js': null, 'ab3.js': null, 'ab4.js': null},
    });
    let result = await findAlternativeFiles(fs, './ab', '/p13', '/p13');
    assert(result.length <= 2);
  });
});
