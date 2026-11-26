import assert from 'assert';
import sinon from 'sinon';
import {findAlternativeFiles} from '../packages/core/utils/src/alternatives.js';

const ROOT = '/project';

// Builds a mock file system. `dirs` maps a directory path to its entries.
// Any path that is not a key in `dirs` is a regular file, unless listed in `special`.
function makeFs(dirs, special = []) {
  const fs = {
    readdir: sinon.spy(async dir => {
      if (!(dir in dirs)) {
        throw new Error('ENOTDIR ' + dir);
      }
      return dirs[dir].slice();
    }),
    stat: sinon.spy(async p => {
      if (p in dirs) {
        return {isDirectory: () => true, isFile: () => false};
      }
      if (special.includes(p)) {
        return {isDirectory: () => false, isFile: () => false};
      }
      return {isDirectory: () => false, isFile: () => true};
    }),
    exists: async () => false,
    findAncestorFile: async () => null,
    findNodeModule: async () => null,
    findFirstFile: async () => null,
    realpath: async p => p,
    readFile: async () => {
      throw new Error('ENOENT');
    },
  };
  return fs;
}

function statted(fs) {
  return fs.stat.getCalls().map(c => c.args[0]);
}

function readdirred(fs) {
  return fs.readdir.getCalls().map(c => c.args[0]);
}

describe('findAllFilesUp (via findAlternativeFiles)', () => {
  it('collects files in the root directory with a leading ./', async () => {
    const fs = makeFs({[ROOT]: ['foo.js', 'bar.js']});
    const res = await findAlternativeFiles(fs, './foo.js', ROOT, ROOT);
    assert.strictEqual(res[0], './foo.js');
  });

  it('recurses into subdirectories and collects nested files', async () => {
    const fs = makeFs({
      [ROOT]: ['sub'],
      [ROOT + '/sub']: ['deep.js'],
    });
    const res = await findAlternativeFiles(fs, './sub/deep.js', ROOT, ROOT);
    assert.strictEqual(res[0], './sub/deep.js');
    assert.ok(readdirred(fs).includes(ROOT + '/sub'));
  });

  it('recurses multiple levels deep', async () => {
    const fs = makeFs({
      [ROOT]: ['a'],
      [ROOT + '/a']: ['b'],
      [ROOT + '/a/b']: ['c.js'],
    });
    const res = await findAlternativeFiles(fs, './a/b/c.js', ROOT, ROOT);
    assert.strictEqual(res[0], './a/b/c.js');
  });

  it('includes directories by default', async () => {
    const fs = makeFs({
      [ROOT]: ['sub'],
      [ROOT + '/sub']: [],
    });
    const res = await findAlternativeFiles(fs, './sub', ROOT, ROOT);
    assert.ok(res.includes('./sub'));
  });

  it('excludes top-level directories when includeDirectories is false', async () => {
    const fs = makeFs({
      [ROOT]: ['sub'],
      [ROOT + '/sub']: [],
    });
    const res = await findAlternativeFiles(
      fs,
      './sub',
      ROOT,
      ROOT,
      true,
      false,
    );
    assert.ok(!res.includes('./sub'));
  });

  it('still recurses into directories when includeDirectories is false', async () => {
    const fs = makeFs({
      [ROOT]: ['sub'],
      [ROOT + '/sub']: ['deep.js'],
    });
    const res = await findAlternativeFiles(
      fs,
      './sub/deep.js',
      ROOT,
      ROOT,
      true,
      false,
    );
    assert.ok(readdirred(fs).includes(ROOT + '/sub'));
    assert.strictEqual(res[0], './sub/deep.js');
  });

  it('omits the leading ./ for top-level entries when leadingDotSlash is false', async () => {
    const fs = makeFs({[ROOT]: ['foo.js']});
    const res = await findAlternativeFiles(fs, 'foo.js', ROOT, ROOT, false);
    assert.strictEqual(res[0], 'foo.js');
    assert.ok(!res.includes('./foo.js'));
  });

  it('ignores entries that are neither files nor directories', async () => {
    const fs = makeFs({[ROOT]: ['weird']}, [ROOT + '/weird']);
    const res = await findAlternativeFiles(fs, './weird', ROOT, ROOT);
    assert.ok(!res.includes('./weird'));
    assert.ok(statted(fs).includes(ROOT + '/weird'));
  });

  it('does not stat entries whose relative path is too long', async () => {
    // specifier length 6 => maxlength 16
    const fs = makeFs({
      [ROOT]: ['short.js', 'averyveryverylongname.js'],
    });
    await findAlternativeFiles(fs, './a.js', ROOT, ROOT);
    const s = statted(fs);
    assert.ok(s.includes(ROOT + '/short.js'));
    assert.ok(!s.includes(ROOT + '/averyveryverylongname.js'));
  });

  it('uses a strict less-than comparison against maxlength', async () => {
    // maxlength 16: './abcdefghijk.js' is exactly 16 chars, './abcdefghij.js' is 15
    const fs = makeFs({
      [ROOT]: ['abcdefghijk.js', 'abcdefghij.js'],
    });
    await findAlternativeFiles(fs, './a.js', ROOT, ROOT);
    const s = statted(fs);
    assert.ok(s.includes(ROOT + '/abcdefghij.js'));
    assert.ok(!s.includes(ROOT + '/abcdefghijk.js'));
  });

  it('does not recurse into directories that are too long', async () => {
    const fs = makeFs({
      [ROOT]: ['longdirectoryname_x', 'ok'],
      [ROOT + '/longdirectoryname_x']: ['f.js'],
      [ROOT + '/ok']: [],
    });
    await findAlternativeFiles(fs, './a.js', ROOT, ROOT);
    const r = readdirred(fs);
    assert.ok(r.includes(ROOT + '/ok'));
    assert.ok(!r.includes(ROOT + '/longdirectoryname_x'));
  });

  it('processes directory entries in sorted order', async () => {
    const fs = makeFs({[ROOT]: ['c.js', 'a.js', 'b.js']});
    await findAlternativeFiles(fs, './a.js', ROOT, ROOT);
    const s = statted(fs).filter(p => p.startsWith(ROOT + '/'));
    assert.deepStrictEqual(s, [
      ROOT + '/a.js',
      ROOT + '/b.js',
      ROOT + '/c.js',
    ]);
  });

  it('handles an empty directory', async () => {
    const fs = makeFs({[ROOT]: []});
    const res = await findAlternativeFiles(fs, './foo.js', ROOT, ROOT);
    assert.deepStrictEqual(res, []);
  });

  it('propagates readdir errors', async () => {
    const fs = makeFs({[ROOT]: ['x.js']});
    fs.readdir = async () => {
      throw new Error('boom');
    };
    await assert.rejects(
      () => findAlternativeFiles(fs, './x.js', ROOT, ROOT),
      /boom/,
    );
  });
});
