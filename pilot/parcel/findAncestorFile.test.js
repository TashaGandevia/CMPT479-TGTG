import assert from 'assert';
import path from 'path';
import {findAncestorFile} from '../packages/core/fs/src/find.js';

// findAncestorFile only calls fs.statSync(...).isFile(), so the team uses a
// tiny fake fs built from a list of paths instead of real temp folders.
function fakeFs({files = [], dirs = []}) {
  return {
    statSync(p) {
      if (files.includes(p)) return {isFile: () => true};
      if (dirs.includes(p)) return {isFile: () => false};
      throw new Error('ENOENT: ' + p);
    },
  };
}

describe('findAncestorFile', function () {
  it('finds a file in the starting directory', function () {
    let fs = fakeFs({files: ['/project/src/package.json']});
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/src', '/project'),
      '/project/src/package.json',
    );
  });

  it('walks up to a parent directory', function () {
    let fs = fakeFs({files: ['/project/package.json']});
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/src/a', '/project'),
      '/project/package.json',
    );
  });

  it('returns the first matching name in fileNames order', function () {
    let fs = fakeFs({files: ['/project/b.json', '/project/a.json']});
    assert.strictEqual(
      findAncestorFile(fs, ['a.json', 'b.json'], '/project', '/project'),
      '/project/a.json',
    );
  });

  it('skips a directory that has the same name and keeps looking', function () {
    let fs = fakeFs({
      dirs: ['/project/src/package.json'],
      files: ['/project/package.json'],
    });
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/src', '/project'),
      '/project/package.json',
    );
  });

  it('stops at the given root and does not look above it', function () {
    let fs = fakeFs({files: ['/package.json']});
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/src', '/project'),
      null,
    );
  });

  it('stops at the filesystem root when root is not an ancestor', function () {
    let fs = fakeFs({});
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/src', '/elsewhere'),
      null,
    );
  });

  it('returns null as soon as it reaches a node_modules folder', function () {
    let fs = fakeFs({files: ['/project/node_modules/package.json']});
    assert.strictEqual(
      findAncestorFile(fs, ['package.json'], '/project/node_modules', '/'),
      null,
    );
  });
});
