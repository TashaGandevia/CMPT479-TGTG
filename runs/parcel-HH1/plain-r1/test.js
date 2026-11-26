import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs({files = {}, realpath} = {}) {
  return {
    readFile: sinon.spy(async (p, enc) => {
      if (!(p in files)) throw new Error('ENOENT: ' + p);
      return files[p];
    }),
    realpathSync: sinon.spy(p => (realpath ? realpath(p) : p)),
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content and computes its byte size without reading the file', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'héllo'});
    assert.strictEqual(result.content, 'héllo');
    assert.strictEqual(result.size, Buffer.byteLength('héllo'));
    assert.strictEqual(fs.readFile.called, false);
  });

  it('reads the file from disk when no code is provided', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let fs = makeFs({files: {[filePath]: 'console.log("hi");'}});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.content, 'console.log("hi");');
    assert.strictEqual(result.size, Buffer.byteLength('console.log("hi");'));
    assert.strictEqual(fs.readFile.calledOnce, true);
    assert.strictEqual(fs.readFile.firstCall.args[0], filePath);
  });

  it('marks a regular project file as source', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(result.size, 0);
  });

  it('does not mark files inside node_modules as source', async () => {
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('does not mark files as source when the real path differs (symlink)', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'link.js');
    let target = path.join(path.sep, 'elsewhere', 'real.js');
    let fs = makeFs({realpath: () => target});
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.strictEqual(result.isSource, false);
  });

  it('returns only content, size and isSource', async () => {
    let filePath = path.join(path.sep, 'project', 'a.js');
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('rejects when the file cannot be read', async () => {
    let filePath = path.join(path.sep, 'project', 'missing.js');
    let fs = makeFs();
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
