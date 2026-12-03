import assert from 'assert';
import sinon from 'sinon';
import path from 'path';
import summarizeRequest from '../packages/core/core/src/summarizeRequest.js';

function makeFs(files = {}) {
  return {
    readFile: sinon.spy(async p => {
      if (p in files) return files[p];
      throw new Error('ENOENT: ' + p);
    }),
    realpathSync: sinon.spy(p => p),
    realpath: sinon.spy(async p => p),
  };
}

describe('summarizeRequest', () => {
  it('uses provided code as content and computes its byte size', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'hello'});
    assert.strictEqual(result.content, 'hello');
    assert.strictEqual(result.size, 5);
    assert.strictEqual(result.isSource, true);
    assert.strictEqual(fs.readFile.callCount, 0);
  });

  it('computes size in bytes for multi-byte code', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let code = 'héllo€';
    let result = await summarizeRequest(fs, {filePath, code});
    assert.strictEqual(result.content, code);
    assert.strictEqual(result.size, Buffer.byteLength(code));
  });

  it('handles empty string code without reading the file', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'a.js');
    let result = await summarizeRequest(fs, {filePath, code: ''});
    assert.strictEqual(result.content, '');
    assert.strictEqual(result.size, 0);
    assert.strictEqual(fs.readFile.callCount, 0);
  });

  it('reads the file from the file system when no code is given', async () => {
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let buf = Buffer.from('abcdef');
    let fs = makeFs({[filePath]: buf});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(fs.readFile.callCount, 1);
    assert.strictEqual(fs.readFile.firstCall.args[0], filePath);
    assert.strictEqual(result.content, buf);
    assert.strictEqual(result.size, 6);
    assert.strictEqual(result.isSource, true);
  });

  it('marks files inside node_modules as not source', async () => {
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let fs = makeFs({[filePath]: Buffer.from('x')});
    let result = await summarizeRequest(fs, {filePath});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.size, 1);
  });

  it('marks node_modules files as not source when code is provided', async () => {
    let filePath = path.join(
      path.sep,
      'project',
      'node_modules',
      'foo',
      'index.js',
    );
    let fs = makeFs();
    let result = await summarizeRequest(fs, {filePath, code: 'abc'});
    assert.strictEqual(result.isSource, false);
    assert.strictEqual(result.content, 'abc');
    assert.strictEqual(result.size, 3);
  });

  it('returns exactly content, size and isSource', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'index.js');
    let result = await summarizeRequest(fs, {filePath, code: 'x'});
    assert.deepStrictEqual(Object.keys(result).sort(), [
      'content',
      'isSource',
      'size',
    ]);
  });

  it('rejects when the file cannot be read', async () => {
    let fs = makeFs();
    let filePath = path.join(path.sep, 'project', 'src', 'missing.js');
    await assert.rejects(() => summarizeRequest(fs, {filePath}), /ENOENT/);
  });
});
